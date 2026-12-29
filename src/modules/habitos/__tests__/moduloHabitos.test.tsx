// Recorrido del módulo completo con el cifrado real.
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { crearSincronizacionDePrueba } from '@modules/sincronizacion/__tests__/sincronizacionDePrueba';

import {
  ProveedorSincronizacion,
  type Sincronizacion,
} from '@modules/sincronizacion/services/contextoSincronizacion';
import { crearAlmacenEnMemoria } from '@shared/database/almacenEnMemoria';
import {
  bloquear,
  claveDeDominio,
  clavesDerivadas,
  inicializarCuenta,
  olvidarDispositivo,
} from '@shared/services/keys/servicioClaves';
import {
  crearServidorEnMemoria,
  type ServidorEnMemoria,
} from '@shared/services/sync/__tests__/servidorEnMemoria';
import { esperarQueSeVaya } from '@shared/testing/desaparicion';
import { fingirHoy } from '@shared/testing/fingirHoy';
import { renderizar } from '@shared/testing/renderizar';

import { Linking } from 'react-native';

import { ProveedorNotificaciones } from '@modules/notificaciones/services/contextoNotificaciones';
import type { Ajustes } from '@modules/perfil/models/perfil';
import { AJUSTES_POR_DEFECTO } from '@modules/perfil/use-cases/gestionPerfil';
import { crearServicioNotificaciones } from '@shared/services/notificaciones/servicioNotificaciones';
import { puertoDePrueba } from '@shared/services/notificaciones/__tests__/puertoDePrueba';
import { llaveDePrueba } from '@shared/testing/llave';

import { crearRepositorioHabitos } from '../repositories/repositorioHabitos';
import { HabitosContenedor } from '../screens/HabitosContenedor';

const mockPerfil: { ajustes: Ajustes } = { ajustes: AJUSTES_POR_DEFECTO };
jest.mock('@modules/perfil/hooks/usePerfil', () => ({
  useAjustes: () => ({ data: mockPerfil.ajustes }),
  useCopiaEnLaNube: () => ({ encendida: true, soloConWifi: false }),
  useGuardarAjustes: () => ({ error: null, reset: () => undefined, mutate: () => undefined }),
}));

const USUARIO = 'usuario-1';
let servidor: ServidorEnMemoria;
let sincronizacion: Sincronizacion;
let avisos: ReturnType<typeof puertoDePrueba>;

beforeEach(async () => {
  bloquear();
  await olvidarDispositivo();
  await inicializarCuenta({ usuarioId: USUARIO, llave: llaveDePrueba() });
  mockPerfil.ajustes = AJUSTES_POR_DEFECTO;
  avisos = puertoDePrueba('sinDecidir');

  const almacen = crearAlmacenEnMemoria();
  servidor = crearServidorEnMemoria();
  sincronizacion = crearSincronizacionDePrueba({
    almacen,
    usuarioId: USUARIO,
    remoto: servidor,
    dispositivoId: 'dispositivo-1',
  });
});

const alAbrirBiblia = jest.fn();
function montar(delAviso: string | null = null) {
  return renderizar(
    <ProveedorSincronizacion
      usuarioId={USUARIO}
      dispositivoId="dispositivo-1"
      construir={async () => sincronizacion}
    >
      <ProveedorNotificaciones servicio={crearServicioNotificaciones(avisos.puerto)}>
        <HabitosContenedor delAviso={delAviso} alAbrirBiblia={alAbrirBiblia} />
      </ProveedorNotificaciones>
    </ProveedorSincronizacion>,
  );
}

async function crearHabito(titulo: string): Promise<void> {
  fireEvent.press(await screen.findByRole('button', { name: 'Nuevo hábito' }));
  fireEvent.changeText(await screen.findByLabelText(/Qué quieres cultivar/), titulo);
  fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));
}

describe('vida de un hábito', () => {
  it('se crea y aparece sin pasar por la red', async () => {
    montar();

    await crearHabito('Leer diez minutos');

    expect(await screen.findByText('Leer diez minutos')).toBeTruthy();
    expect(servidor.filas()).toHaveLength(0);
  });

  it('marcar hoy cambia la acción y no habla de días perdidos', async () => {
    montar();
    await crearHabito('Leer diez minutos');

    fireEvent.press(await screen.findByRole('button', { name: 'Marcar hoy' }));

    expect(await screen.findByRole('button', { name: 'Hecho hoy' })).toBeTruthy();
    // Lo que se muestra es lo cumplido. Nunca «llevas X días sin».
    expect(await screen.findByText(/1 día en los últimos 30/)).toBeTruthy();
  });

  it('se puede deshacer el día sin que quede constancia de un fallo', async () => {
    montar();
    await crearHabito('Orar por la mañana');
    fireEvent.press(await screen.findByRole('button', { name: 'Marcar hoy' }));
    await screen.findByRole('button', { name: 'Hecho hoy' });

    fireEvent.press(screen.getByRole('button', { name: 'Hecho hoy' }));

    expect(await screen.findByRole('button', { name: 'Marcar hoy' })).toBeTruthy();
    // Ni siquiera un cero: contar lo que falta es un reproche con forma de dato.
    expect(screen.queryByText(/en los últimos 30/)).toBeNull();
  });

  it('al sincronizar, el servidor no ve el título', async () => {
    montar();
    await crearHabito('Volver a hablar con mi padre');
    await screen.findByText('Volver a hablar con mi padre');

    await sincronizacion.motor.sincronizar();

    expect(JSON.stringify(servidor.filas())).not.toContain('mi padre');
  });

  it('no deja crear un hábito sin título', async () => {
    montar();
    fireEvent.press(await screen.findByRole('button', { name: 'Nuevo hábito' }));

    fireEvent.press(await screen.findByRole('button', { name: 'Guardar' }));

    expect(await screen.findByText('Escribe qué quieres cultivar.')).toBeTruthy();
  });

  it('eliminar lo retira de la lista pero lo deja en la papelera', async () => {
    montar();
    await crearHabito('Para borrar');
    fireEvent.press(await screen.findByRole('button', { name: 'Para borrar' }));
    fireEvent.press(await screen.findByRole('button', { name: 'Editar hábito' }));

    fireEvent.press(await screen.findByRole('button', { name: 'Eliminar' }));

    await esperarQueSeVaya(() => screen.queryByText('Para borrar'));
    const registros = await sincronizacion.almacen.listar('habits', { incluirEliminados: true });
    expect(registros[0]?.eliminadoEn).not.toBeNull();
  });
});

describe('los días que se hizo', () => {
  // Las diez y media de la noche del 28 en Bogotá: en Londres ya es 29.
  beforeEach(() => {
    fingirHoy('2026-12-29T03:30:00.000Z');
  });
  afterEach(() => jest.useRealTimers());

  const HOY = 'Lunes, 28 de diciembre de 2026, hoy';
  const AYER = 'Domingo, 27 de diciembre de 2026';
  const marcados = () =>
    screen
      .queryAllByRole('button', { selected: true })
      .map(({ props }) => (props as { accessibilityLabel: string }).accessibilityLabel);
  const tocar = (name: string) => fireEvent.press(screen.getByRole('button', { name }));
  const abrirLeer = async (): Promise<void> => {
    montar();
    await crearHabito('Leer');
    fireEvent.press(await screen.findByRole('button', { name: 'Leer' }));
    await screen.findByRole('button', { name: HOY });
  };

  it('desde uno de lectura se abre la Biblia, y desde los demás no se ofrece', async () => {
    await abrirLeer();
    expect(screen.queryByRole('button', { name: 'Abrir la Biblia' })).toBeNull();

    tocar('Editar hábito');
    fireEvent.press(await screen.findByRole('button', { name: 'Categoría: Lectura' }));
    tocar('Guardar');
    fireEvent.press(await screen.findByRole('button', { name: 'Abrir la Biblia' }));
    expect(alAbrirBiblia).toHaveBeenCalledTimes(1);
  });

  it('sin ninguno, ni un cero', async () => {
    await abrirLeer();

    expect(marcados()).toEqual([]);
    expect(screen.queryByText(/anotado/)).toBeNull();
    expect(screen.queryByText(/en total/)).toBeNull();
  });

  it('se anota uno que se olvidó, y se quita si no era', async () => {
    await abrirLeer();
    tocar(AYER);

    await waitFor(() => expect(marcados()).toEqual([AYER]));
    expect(screen.getByText('1 día anotado')).toBeTruthy();
    expect(screen.getByText('1 día en total, el 27 de diciembre de 2026')).toBeTruthy();

    tocar(HOY);
    await waitFor(() => expect(marcados()).toEqual([AYER, HOY]));
    tocar(AYER);
    await waitFor(() => expect(marcados()).toEqual([HOY]));

    // Lo mismo se ve en la lista.
    tocar('Volver');
    expect(await screen.findByRole('button', { name: 'Hecho hoy' })).toBeTruthy();
    expect(await screen.findByText(/1 día en los últimos 30/)).toBeTruthy();
  });

  it('dos toques seguidos al mismo día lo dejan como estaba', async () => {
    await abrirLeer();
    tocar(AYER);
    tocar(AYER);
    tocar(HOY);

    await waitFor(() => expect(marcados()).toEqual([HOY]));
  });

  it('mes a mes, y el año de una vez', async () => {
    await abrirLeer();
    tocar(HOY);
    tocar(AYER);
    tocar('Mes anterior');
    // En noviembre no hay ninguno, y no se dice nada.
    await waitFor(() => expect(screen.getByText(/^2 días en total/)).toBeTruthy());
    expect(screen.queryByText(/anotado/)).toBeNull();
    tocar('Lunes, 30 de noviembre de 2026');
    expect(await screen.findByText('1 día anotado')).toBeTruthy();
    expect(screen.getByText('3 días en total, desde el 30 de noviembre de 2026')).toBeTruthy();

    fireEvent.press(screen.getByA11yHint('Elegir otro año'));
    expect(marcados()).toEqual(['2026']);
    expect(screen.queryByText(/anotado/)).toBeNull();
    tocar('2026');
    expect(marcados()).toEqual(['Noviembre', 'Diciembre']);
    expect(screen.getByText('3 días anotados')).toBeTruthy();
  });

  it('mañana todavía no, y hacia atrás hasta el año pasado', async () => {
    await abrirLeer();

    const manana = screen.getByRole('button', { name: 'Martes, 29 de diciembre de 2026' });
    expect(manana.props.accessibilityState).toMatchObject({ disabled: true });
    fireEvent.press(screen.getByA11yHint('Elegir otro año'));
    const inactivo = (name: string) =>
      screen.getByRole('button', { name }).props.accessibilityState.disabled;
    expect([inactivo('2024'), inactivo('2025')]).toEqual([true, false]);
  });

  it('enseña lo que se escribió de él, y al corregirlo se vuelve aquí', async () => {
    montar();
    fireEvent.press(await screen.findByRole('button', { name: 'Nuevo hábito' }));
    fireEvent.changeText(await screen.findByLabelText(/Qué quieres cultivar/), 'Leer');
    fireEvent.changeText(screen.getByLabelText('Descripción'), 'Antes de dormir.');
    tocar('Categoría: Lectura');
    tocar('Guardar');
    fireEvent.press(await screen.findByRole('button', { name: 'Leer' }));

    expect(await screen.findByText('Antes de dormir.')).toBeTruthy();
    expect(screen.getByText('Cada día · Lectura')).toBeTruthy();

    tocar('Editar hábito');
    fireEvent.changeText(await screen.findByDisplayValue('Leer'), 'Leer un salmo');
    tocar('Guardar');
    expect(await screen.findByText('Leer un salmo')).toBeTruthy();
    expect(screen.getByRole('button', { name: HOY })).toBeTruthy();
  });

  it('si se borra en otro teléfono mientras se mira, queda la lista', async () => {
    await abrirLeer();
    const [suyo] = await sincronizacion.almacen.listar('habits');
    await sincronizacion.motor.registrarEliminacionLocal('habits', suyo?.id ?? '');
    tocar(HOY);

    expect(await screen.findByRole('button', { name: 'Nuevo hábito' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Leer' })).toBeNull();
  });
});

describe('el recordatorio', () => {
  const guardar = () => fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));

  /** Abre un hábito nuevo con título y el recordatorio encendido. */
  async function encender(titulo = 'Leer'): Promise<void> {
    fireEvent.press(await screen.findByRole('button', { name: 'Nuevo hábito' }));
    fireEvent.changeText(await screen.findByLabelText(/Qué quieres cultivar/), titulo);
    fireEvent(screen.getByLabelText('Recordármelo'), 'valueChange', true);
  }

  const guardados = async () =>
    (await sincronizacion.almacen.listar('habits')).map(({ metadatos }) => [
      metadatos.reminder_enabled,
      metadatos.reminder_time,
    ]);

  it('explica para qué es el permiso, y solo lo pide al guardar', async () => {
    montar();
    await encender();

    expect(await screen.findByText(/el teléfono te pedirá permiso/)).toBeTruthy();
    expect(screen.getByText('Te avisaremos cada día a las 08:00.')).toBeTruthy();
    expect(avisos.telefono.preguntas).toBe(0);

    guardar();
    await screen.findByText('Leer');
    expect(avisos.telefono.preguntas).toBe(1);
    expect(await guardados()).toEqual([[true, '08:00']]);
  });

  it('sin recordatorio no se pide nada', async () => {
    montar();
    await crearHabito('Leer');

    await screen.findByText('Leer');
    expect(avisos.telefono.preguntas).toBe(0);
    expect(await guardados()).toEqual([[false, null]]);
  });

  it('decir que no al permiso no pierde el hábito, ni se vuelve a preguntar', async () => {
    avisos.telefono.respuesta = 'denegado';
    const abrirAjustes = jest.spyOn(Linking, 'openSettings').mockResolvedValue(undefined);
    montar();
    await encender();
    guardar();
    fireEvent.press(await screen.findByRole('button', { name: 'Leer' }));
    fireEvent.press(await screen.findByRole('button', { name: 'Editar hábito' }));

    expect(await screen.findByText(/no permite avisos de Agenda de Líder/)).toBeTruthy();
    expect(screen.queryByText(/Te avisaremos/)).toBeNull();
    fireEvent.press(screen.getByRole('button', { name: 'Abrir los ajustes del teléfono' }));
    expect(abrirAjustes).toHaveBeenCalled();

    guardar();
    await screen.findByRole('button', { name: 'Editar hábito' });
    expect(avisos.telefono.preguntas).toBe(1);
  });

  it('la hora se escribe como se quiera, pero tiene que ser una hora', async () => {
    montar();
    await encender();
    fireEvent.changeText(screen.getByLabelText('¿A qué hora?'), '25');
    expect(screen.queryByText(/Te avisaremos/)).toBeNull();
    guardar();
    expect(await screen.findByText(/Escribe una hora del día/)).toBeTruthy();

    fireEvent.changeText(screen.getByLabelText('¿A qué hora?'), '9.15');
    expect(await screen.findByText('Te avisaremos cada día a las 09:15.')).toBeTruthy();
    guardar();
    await screen.findByText('Leer');
    expect(await guardados()).toEqual([[true, '09:15']]);
  });

  it('una hora a medio escribir no impide guardar si está apagado', async () => {
    montar();
    await encender();
    fireEvent.changeText(screen.getByLabelText('¿A qué hora?'), '9:');
    fireEvent(screen.getByLabelText('Recordármelo'), 'valueChange', false);
    guardar();

    await screen.findByText('Leer');
    expect(await guardados()).toEqual([[false, null]]);
  });

  it('avisa antes de guardar de que en horario de silencio no sonará', async () => {
    montar();
    await encender();
    fireEvent.changeText(screen.getByLabelText('¿A qué hora?'), '22:30');

    expect(await screen.findByText(/tu horario de silencio va de 22:00 a 07:00/)).toBeTruthy();
    expect(screen.queryByText(/Te avisaremos/)).toBeNull();
    guardar();
    await screen.findByText('Leer');
    // No va a sonar, así que preguntar por el permiso sería para nada.
    expect(avisos.telefono.preguntas).toBe(0);
  });

  it('y de que ya hay tantos como la persona quiso', async () => {
    mockPerfil.ajustes = { ...AJUSTES_POR_DEFECTO, maxEspiritualesAlDia: 1 };
    montar();
    await encender('Leer');
    guardar();
    await screen.findByText('Leer');

    await encender('Orar');
    expect(await screen.findByText(/Tu máximo es 1 recordatorio al día/)).toBeTruthy();

    // El que ya estaba, abierto otra vez, no compite consigo mismo.
    fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));
    fireEvent.press(screen.getByRole('button', { name: 'Salir sin guardar' }));
    fireEvent.press(await screen.findByRole('button', { name: 'Leer' }));
    fireEvent.press(await screen.findByRole('button', { name: 'Editar hábito' }));
    expect(await screen.findByText('Te avisaremos cada día a las 08:00.')).toBeTruthy();
  });

  it('uno semanal dice qué día', async () => {
    montar();
    await encender();
    fireEvent.press(screen.getByRole('button', { name: 'Frecuencia: Cada semana' }));

    expect(
      await screen.findByText(
        /Te avisaremos cada (lunes|martes|miércoles|jueves|viernes|sábado|domingo) a las 08:00/,
      ),
    ).toBeTruthy();
  });
});

describe('qué días', () => {
  const DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
  const dia = (nombre: string) => screen.getByRole('button', { name: `¿Qué días?: ${nombre}` });
  const tocar = (...nombres: string[]): void =>
    nombres.forEach((nombre) => fireEvent.press(dia(nombre)));
  const elegidos = (): string[] =>
    DIAS.filter((nombre) => dia(nombre).props.accessibilityState.selected);
  const frecuencia = (cual: string): void =>
    void fireEvent.press(screen.getByRole('button', { name: `Frecuencia: ${cual}` }));
  const guardar = (): void => void fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));
  const configuracion = async () =>
    (await sincronizacion.almacen.listar('habits')).map(({ metadatos }) => [
      metadatos.frequency,
      metadatos.schedule_config,
    ]);

  const nuevo = async (): Promise<void> => {
    // Un miércoles, en Bogotá.
    fingirHoy('2026-09-02T15:00:00.000Z');
    montar();
    fireEvent.press(await screen.findByRole('button', { name: 'Nuevo hábito' }));
    fireEvent.changeText(await screen.findByLabelText(/Qué quieres cultivar/), 'Leer');
  };
  afterEach(() => jest.useRealTimers());

  it('cada día y cada mes no los preguntan', async () => {
    await nuevo();
    expect(screen.queryByText('¿Qué días?')).toBeNull();
    frecuencia('Cada mes');
    expect(screen.queryByText('¿Qué días?')).toBeNull();
  });

  it('cada semana empieza en el de hoy, y se le pueden sumar otros', async () => {
    await nuevo();
    frecuencia('Cada semana');
    expect(elegidos()).toEqual(['Miércoles']);
    tocar('Lunes');
    expect(elegidos()).toEqual(['Lunes', 'Miércoles']);
    // Quitarlos todos no deja una semana sin ninguno.
    tocar('Lunes', 'Miércoles');
    expect(elegidos()).toEqual(['Miércoles']);
    tocar('Viernes', 'Domingo', 'Miércoles');
    guardar();

    await screen.findByText('Leer');
    expect(await configuracion()).toEqual([['weekly', { dias: [5, 7] }]]);
    fireEvent.press(await screen.findByRole('button', { name: 'Leer' }));
    fireEvent.press(await screen.findByRole('button', { name: 'Editar hábito' }));
    await screen.findByText('¿Qué días?');
    expect(elegidos()).toEqual(['Viernes', 'Domingo']);
  });

  it('a mi manera, sin elegir ninguno, vale cualquiera', async () => {
    await nuevo();
    frecuencia('A mi manera');
    expect(elegidos()).toEqual([]);
    expect(screen.getByText('Si no eliges ninguno, vale cualquier día.')).toBeTruthy();
    fireEvent(screen.getByLabelText('Recordármelo'), 'valueChange', true);
    expect(await screen.findByText('Te avisaremos cada día a las 08:00.')).toBeTruthy();
    tocar('Sábado');
    expect(await screen.findByText('Te avisaremos cada sábado a las 08:00.')).toBeTruthy();
    expect(screen.queryByText(/Si no eliges ninguno/)).toBeNull();
  });

  it('si al final es cada día, los que se eligieron no siguen mandando', async () => {
    await nuevo();
    frecuencia('A mi manera');
    tocar('Sábado');
    frecuencia('Cada día');
    guardar();
    await screen.findByText('Leer');
    expect(await configuracion()).toEqual([['daily', { dias: [] }]]);
  });
});

describe('al llegar desde un aviso', () => {
  const titulos = () =>
    screen
      .getAllByRole('button', { name: /^(Leer|Orar|Caminar)$/ })
      .map(({ props }) => (props as { accessibilityLabel: string }).accessibilityLabel);

  it('el suyo está el primero, listo para marcarlo, y los demás siguen en su orden', async () => {
    const primera = montar();
    for (const titulo of ['Leer', 'Orar', 'Caminar']) {
      await crearHabito(titulo);
      await screen.findByRole('button', { name: titulo });
    }
    const antes = titulos();
    const ultimo = antes[2] ?? '';
    const { habitos } = await crearRepositorioHabitos({
      ...sincronizacion,
      usuarioId: USUARIO,
      claveHabito: () => claveDeDominio('habito'),
      claveHash: () => clavesDerivadas().claveHash,
    }).listar();
    const suyo = habitos.find(({ titulo }) => titulo === ultimo);
    primera.unmount();

    montar(suyo?.id ?? null);
    await screen.findByRole('button', { name: ultimo });
    expect(titulos()).toEqual([ultimo, antes[0], antes[1]]);
    expect(screen.queryByText('Eso ya no está disponible.')).toBeNull();

    // Si se borra desde aquí, quien lo ha borrado ya sabe que no está.
    fireEvent.press(screen.getByRole('button', { name: ultimo }));
    fireEvent.press(await screen.findByRole('button', { name: 'Editar hábito' }));
    fireEvent.press(await screen.findByRole('button', { name: 'Eliminar' }));
    await esperarQueSeVaya(() => screen.queryByRole('button', { name: 'Eliminar' }));
    await esperarQueSeVaya(() => screen.queryByRole('button', { name: ultimo }));
    expect(titulos()).toEqual([antes[0], antes[1]]);
    expect(screen.queryByText('Eso ya no está disponible.')).toBeNull();
  });

  it('si ya no existe se dice sin contar cuál era, y los demás siguen ahí', async () => {
    const primera = montar();
    await crearHabito('Leer');
    await screen.findByRole('button', { name: 'Leer' });
    primera.unmount();

    montar('3f2504e0-4f89-41d3-9a0c-0305e82c3301');

    expect(await screen.findByText('Eso ya no está disponible.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Leer' })).toBeTruthy();
  });
});
