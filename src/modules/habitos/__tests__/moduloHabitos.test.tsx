// Recorrido del módulo completo con el cifrado real.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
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
import es from '@shared/i18n/locales/es.json';
import type { PorSeguir } from '@shared/navigation/tipos';
import { esperarQueSeVaya } from '@shared/testing/desaparicion';
import { fingirHoy } from '@shared/testing/fingirHoy';
import { renderizar } from '@shared/testing/renderizar';

import { AppState, Linking } from 'react-native';

import { ProveedorNotificaciones } from '@modules/notificaciones/services/contextoNotificaciones';
import type { Ajustes } from '@modules/perfil/models/perfil';
import { AJUSTES_POR_DEFECTO } from '@modules/perfil/use-cases/gestionPerfil';
import { crearServicioNotificaciones } from '@shared/services/notificaciones/servicioNotificaciones';
import { puertoDePrueba } from '@shared/services/notificaciones/__tests__/puertoDePrueba';
import { llaveDePrueba } from '@shared/testing/llave';

import { SieteDias } from '../components/SieteDias';
import { crearRepositorioHabitos } from '../repositories/repositorioHabitos';
import { HabitosContenedor } from '../screens/HabitosContenedor';

const mockPerfil: { ajustes: Ajustes } = { ajustes: AJUSTES_POR_DEFECTO };
jest.mock('@modules/perfil/hooks/usePerfil', () => ({
  useAjustes: () => ({ data: mockPerfil.ajustes }),
  useCopiaEnLaNube: () => ({ encendida: true, soloConWifi: false }),
  useGuardarAjustes: () => ({ error: null, reset: () => undefined, mutate: () => undefined }),
}));

const { habitos, recordatorio } = es;
const USUARIO = 'usuario-1';
let servidor: ServidorEnMemoria;
let sincronizacion: Sincronizacion;
let avisos: ReturnType<typeof puertoDePrueba>;

beforeEach(async () => {
  bloquear();
  await olvidarDispositivo(USUARIO);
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
const alVerAgenda = jest.fn();
const construir = async (): Promise<Sincronizacion> => sincronizacion;
interface Llegada {
  readonly porSeguir?: PorSeguir;
}
const modulo = (llegada: Llegada = {}) => (
  <ProveedorSincronizacion
    usuarioId={USUARIO}
    dispositivoId="dispositivo-1"
    construir={construir}
    sincronizarEnSegundoPlano={false}
  >
    <ProveedorNotificaciones servicio={crearServicioNotificaciones(avisos.puerto)}>
      <HabitosContenedor alAbrirBiblia={alAbrirBiblia} alVerAgenda={alVerAgenda} {...llegada} />
    </ProveedorNotificaciones>
  </ProveedorSincronizacion>
);
let montada: ReturnType<typeof renderizar>;
const montar = (llegada: Llegada = {}) => (montada = renderizar(modulo(llegada)));
const llegar = (porSeguir: PorSeguir): Promise<void> =>
  act(async () => montada.rerender(modulo({ porSeguir })));

const boton = (name: string | RegExp) => screen.queryByRole('button', { name });
const pulsar = async (name: string | RegExp): Promise<void> => {
  const uno = await screen.findByRole('button', { name });
  await act(async () => void fireEvent.press(uno));
};
const guardar = (): Promise<void> => pulsar('Guardar');

/** El «+» de la barra, con los hábitos delante. */
async function nuevo(titulo: string): Promise<void> {
  await screen.findByRole('header', { name: habitos.titulo });
  await llegar({ clave: 'nuevo' });
  fireEvent.changeText(await screen.findByLabelText(habitos.campoTitulo), titulo);
}
async function crearHabito(titulo: string): Promise<void> {
  await nuevo(titulo);
  await guardar();
  await screen.findByRole('button', { name: titulo });
}
/** El círculo de su tarjeta. */
const deHoy = (titulo: string) =>
  screen.findByRole('checkbox', { name: habitos.hechoHoyDe.replace('{{titulo}}', titulo) });
const marcarHoy = async (titulo: string): Promise<void> =>
  void fireEvent.press(await deHoy(titulo));
const queEste = async (titulo: string, checked: boolean): Promise<void> => {
  await waitFor(() =>
    expect(
      screen.getByRole('checkbox', {
        name: habitos.hechoHoyDe.replace('{{titulo}}', titulo),
        checked,
      }),
    ).toBeTruthy(),
  );
};
const loQueDice = (titulo: string) => boton(titulo)?.props.accessibilityValue.text;

describe('vida de un hábito', () => {
  it('se crea y aparece sin pasar por la red', async () => {
    montar();

    await crearHabito('Leer diez minutos');

    expect(await screen.findByText('Leer diez minutos')).toBeTruthy();
    expect(servidor.filas()).toHaveLength(0);
  });

  it('sin ninguno, se invita a empezar por uno pequeño', async () => {
    montar();
    expect(await screen.findByText(habitos.sinHabitos)).toBeTruthy();
    await pulsar(habitos.nuevo);
    expect(await screen.findByLabelText(habitos.campoTitulo)).toBeTruthy();
  });

  it('marcar hoy se cuenta, y no se habla de días perdidos', async () => {
    montar();
    await crearHabito('Leer diez minutos');
    await queEste('Leer diez minutos', false);
    // Ni siquiera un cero: contar lo que falta es un reproche con forma de dato.
    expect(loQueDice('Leer diez minutos')).toBeUndefined();
    await marcarHoy('Leer diez minutos');

    await queEste('Leer diez minutos', true);
    await waitFor(() => expect(loQueDice('Leer diez minutos')).toBe('1 día en los últimos 30'));
    expect(screen.getByText(habitos.enSieteDias_one)).toBeTruthy();
  });

  it('se puede deshacer el día sin que quede constancia de un fallo', async () => {
    montar();
    await crearHabito('Orar por la mañana');
    await marcarHoy('Orar por la mañana');
    await queEste('Orar por la mañana', true);
    await marcarHoy('Orar por la mañana');

    await queEste('Orar por la mañana', false);
    await waitFor(() => expect(loQueDice('Orar por la mañana')).toBeUndefined());
    expect(screen.queryByText(/en los últimos/)).toBeNull();
  });

  it('entre todos se cuentan las veces de los últimos siete días', async () => {
    montar();
    for (const titulo of ['Leer', 'Orar']) {
      await crearHabito(titulo);
      await marcarHoy(titulo);
      await queEste(titulo, true);
    }
    expect(await screen.findByText('2 veces en los últimos siete días')).toBeTruthy();
    await pulsar(habitos.verAgenda);
    expect(alVerAgenda).toHaveBeenCalled();
  });

  it('del que es una vez al mes no se pinta la semana, que no diría nada', async () => {
    montar();
    await nuevo('Ayunar');
    await pulsar(`${habitos.campoFrecuencia}: ${habitos.frecuencias.monthly}`);
    await guardar();
    await marcarHoy('Ayunar');
    expect(await screen.findByText('1 día en los últimos 30')).toBeTruthy();
    expect(screen.UNSAFE_queryByType(SieteDias)).toBeNull();
    // El día solo se dice si es el de su aviso: sin él, vale cualquiera.
    expect(screen.getByText(habitos.frecuencias.monthly)).toBeTruthy();
    await pulsar('Ayunar');
    await pulsar(habitos.editar);
    fireEvent(await screen.findByLabelText(es.recordatorio.titulo), 'valueChange', true);
    fireEvent.changeText(await screen.findByLabelText(es.recordatorio.hora), '13:00');
    await guardar();
    expect(await screen.findByText(/^El día \d+ de cada mes, 13:00$/)).toBeTruthy();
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
    await pulsar(habitos.nuevo);
    await guardar();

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
  /** Junto al nombre del mes, o del año. */
  const cuantos = () => screen.queryByText(/^\d+ días?$/)?.props.children as string | undefined;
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
    expect(cuantos()).toBeUndefined();
    expect(screen.queryByText(/en total/)).toBeNull();
  });

  it('abierta de un día para otro, lo de anoche no sale hecho hoy', async () => {
    jest.mocked(AppState.addEventListener).mockClear();
    montar();
    await crearHabito('Leer');
    await marcarHoy('Leer');
    await queEste('Leer', true);

    // Las siete de la mañana del 29. El teléfono se había quedado con la aplicación abierta.
    fingirHoy('2026-12-29T12:00:00.000Z');
    act(() =>
      jest.mocked(AppState.addEventListener).mock.calls.forEach(([, avisar]) => avisar('active')),
    );
    await queEste('Leer', false);

    // Marcarlo es marcar hoy, y no quitar lo de ayer.
    await marcarHoy('Leer');
    await queEste('Leer', true);
    await waitFor(() => expect(loQueDice('Leer')).toBe('2 días en los últimos 30'));
  });

  it('se anota uno que se olvidó, y se quita si no era', async () => {
    await abrirLeer();
    tocar(AYER);

    await waitFor(() => expect(marcados()).toEqual([AYER]));
    expect(cuantos()).toBe('1 día');
    expect(screen.getByText('1 día en total, el 27 de diciembre de 2026')).toBeTruthy();

    tocar(HOY);
    await waitFor(() => expect(marcados()).toEqual([AYER, HOY]));
    tocar(AYER);
    await waitFor(() => expect(marcados()).toEqual([HOY]));

    // Lo mismo se ve en la lista.
    tocar('Volver');
    await queEste('Leer', true);
    await waitFor(() => expect(loQueDice('Leer')).toBe('1 día en los últimos 30'));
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
    expect(cuantos()).toBeUndefined();
    tocar('Lunes, 30 de noviembre de 2026');
    expect(
      await screen.findByText('3 días en total, desde el 30 de noviembre de 2026'),
    ).toBeTruthy();
    expect(cuantos()).toBe('1 día');

    fireEvent.press(screen.getByA11yHint('Elegir otro año'));
    expect(marcados()).toEqual(['2026']);
    expect(cuantos()).toBeUndefined();
    tocar('2026');
    expect(marcados()).toEqual(['Noviembre', 'Diciembre']);
    expect(cuantos()).toBe('3 días');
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
    await nuevo('Leer');
    fireEvent.changeText(screen.getByLabelText(habitos.campoDescripcion), 'Antes de dormir.');
    tocar('Categoría: Lectura');
    await guardar();
    // En la lista, cada cuánto y la nota se leen con él.
    await waitFor(() =>
      expect(boton('Leer')?.props.accessibilityHint).toBe('Cada día · Antes de dormir.'),
    );
    await pulsar('Leer');

    expect(await screen.findByText('Antes de dormir.')).toBeTruthy();
    expect(screen.getByText('Cada día · Lectura')).toBeTruthy();

    tocar('Editar hábito');
    fireEvent.changeText(await screen.findByDisplayValue('Leer'), 'Leer un salmo');
    tocar('Guardar');
    expect(await screen.findByText('Leer un salmo')).toBeTruthy();
    expect(await screen.findByRole('button', { name: HOY })).toBeTruthy();
  });

  it('se deja en pausa y se retoma como estaba, con lo anotado', async () => {
    await abrirLeer();
    tocar(AYER);
    await waitFor(() => expect(marcados()).toEqual([AYER]));

    tocar(habitos.pausar);
    expect(await screen.findByText(habitos.enPausa)).toBeTruthy();
    expect(screen.getByText('Cada día · En pausa')).toBeTruthy();
    expect(marcados()).toEqual([AYER]);
    const [enPausa] = await sincronizacion.almacen.listar('habits');
    expect(enPausa?.metadatos.is_active).toBe(false);

    tocar(habitos.retomar);
    expect(await screen.findByRole('button', { name: habitos.pausar })).toBeTruthy();
    const [retomado] = await sincronizacion.almacen.listar('habits');
    expect(retomado?.metadatos).toEqual({ ...enPausa?.metadatos, is_active: true });
  });

  it('si se borra en otro teléfono mientras se mira, queda la lista', async () => {
    await abrirLeer();
    const [suyo] = await sincronizacion.almacen.listar('habits');
    await sincronizacion.motor.registrarEliminacionLocal('habits', suyo?.id ?? '');
    tocar(HOY);

    expect(await screen.findByText(habitos.sinHabitos)).toBeTruthy();
    expect(boton('Leer')).toBeNull();
  });
});

describe('el recordatorio', () => {
  const CUANDO_SUENA = /^Cada .+, \d\d:\d\d$/;
  /** Abre un hábito nuevo con título y el recordatorio encendido. */
  async function encender(titulo = 'Leer'): Promise<void> {
    await nuevo(titulo);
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

    expect(await screen.findByText(recordatorio.situacion.porPedir)).toBeTruthy();
    expect(screen.getByText('Cada día, 08:00')).toBeTruthy();
    expect(avisos.telefono.preguntas).toBe(0);

    await guardar();
    await screen.findByText('Leer');
    expect(avisos.telefono.preguntas).toBe(1);
    expect(await guardados()).toEqual([[true, '08:00']]);
  });

  it('mientras se contesta al permiso no se puede guardar otra vez', async () => {
    let contestar = (): void => undefined;
    avisos.telefono.pensando = new Promise((resolver) => (contestar = resolver));
    montar();
    await encender();
    await guardar();
    await waitFor(() => expect(avisos.telefono.preguntas).toBe(1));
    expect(boton('Guardar')?.props.accessibilityState.disabled).toBe(true);
    await guardar();

    await act(async () => contestar());
    await screen.findByText('Leer');
    expect(await guardados()).toHaveLength(1);
  });

  it('a quien ha elegido que el aviso diga de qué es, se le dice eso', async () => {
    mockPerfil.ajustes = { ...AJUSTES_POR_DEFECTO, detalleNotificacion: 'area' };
    montar();
    await encender();
    expect(await screen.findByText(recordatorio.privacidad.area)).toBeTruthy();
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
    await guardar();
    fireEvent.press(await screen.findByRole('button', { name: 'Leer' }));
    fireEvent.press(await screen.findByRole('button', { name: 'Editar hábito' }));

    expect(await screen.findByText(/no permite avisos de Agenda de Líder/)).toBeTruthy();
    expect(screen.queryByText(CUANDO_SUENA)).toBeNull();
    fireEvent.press(screen.getByRole('button', { name: 'Abrir los ajustes del teléfono' }));
    expect(abrirAjustes).toHaveBeenCalled();

    await guardar();
    await screen.findByRole('button', { name: 'Editar hábito' });
    expect(avisos.telefono.preguntas).toBe(1);
  });

  it('la hora se escribe como se quiera, pero tiene que ser una hora', async () => {
    montar();
    await encender();
    fireEvent.changeText(screen.getByLabelText('¿A qué hora?'), '25');
    expect(screen.queryByText(CUANDO_SUENA)).toBeNull();
    await guardar();
    expect(await screen.findByText(/Escribe una hora del día/)).toBeTruthy();

    fireEvent.changeText(screen.getByLabelText('¿A qué hora?'), '9.15');
    expect(await screen.findByText('Cada día, 09:15')).toBeTruthy();
    await guardar();
    await screen.findByText('Leer');
    expect(await guardados()).toEqual([[true, '09:15']]);

    // En la lista se ve a cuál le toca cada cosa; en pausa no avisa, y no se dice.
    expect(await screen.findByText('Cada día, 09:15')).toBeTruthy();
    await pulsar('Leer');
    await pulsar(habitos.pausar);
    expect(await screen.findByText('Cada día · En pausa')).toBeTruthy();
  });

  it('una hora a medio escribir no impide guardar si está apagado', async () => {
    montar();
    await encender();
    fireEvent.changeText(screen.getByLabelText('¿A qué hora?'), '9:');
    fireEvent(screen.getByLabelText('Recordármelo'), 'valueChange', false);
    await guardar();

    await screen.findByText('Leer');
    expect(await guardados()).toEqual([[false, null]]);
  });

  it('avisa antes de guardar de que en horario de silencio no sonará', async () => {
    montar();
    await encender();
    fireEvent.changeText(screen.getByLabelText('¿A qué hora?'), '22:30');

    expect(await screen.findByText(/tus horas sin avisos van de 22:00 a 07:00/)).toBeTruthy();
    expect(screen.queryByText(CUANDO_SUENA)).toBeNull();
    await guardar();
    await screen.findByText('Leer');
    // No va a sonar, así que preguntar por el permiso sería para nada.
    expect(avisos.telefono.preguntas).toBe(0);
  });

  it('y de que ya hay tantos como la persona quiso', async () => {
    mockPerfil.ajustes = { ...AJUSTES_POR_DEFECTO, maxEspiritualesAlDia: 1 };
    montar();
    await encender('Leer');
    await guardar();
    await screen.findByText('Leer');

    // A la misma hora llegan juntos: cuentan como uno.
    await encender('Orar');
    expect(await screen.findByText('Cada día, 08:00')).toBeTruthy();
    fireEvent.changeText(screen.getByLabelText('¿A qué hora?'), '9:00');
    expect(await screen.findByText(/ya tienes tu máximo de 1 al día/)).toBeTruthy();

    // El que ya estaba, abierto otra vez, no compite consigo mismo.
    await pulsar('Cerrar');
    await pulsar(es.salida.salir);
    fireEvent.press(await screen.findByRole('button', { name: 'Leer' }));
    fireEvent.press(await screen.findByRole('button', { name: 'Editar hábito' }));
    expect(await screen.findByText('Cada día, 08:00')).toBeTruthy();
  });

  it('uno semanal dice qué día', async () => {
    montar();
    await encender();
    await pulsar(`${habitos.campoFrecuencia}: ${habitos.frecuencias.weekly}`);

    expect(
      await screen.findByText(
        /^Cada (lunes|martes|miércoles|jueves|viernes|sábado|domingo), 08:00$/,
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
    void fireEvent.press(
      screen.getByRole('button', { name: `${habitos.campoFrecuencia}: ${cual}` }),
    );
  const configuracion = async () =>
    (await sincronizacion.almacen.listar('habits')).map(({ metadatos }) => [
      metadatos.frequency,
      metadatos.schedule_config,
    ]);

  const unoNuevo = async (): Promise<void> => {
    // Un miércoles, en Bogotá.
    fingirHoy('2026-09-02T15:00:00.000Z');
    montar();
    await nuevo('Leer');
  };
  afterEach(() => jest.useRealTimers());

  it('cada día y cada mes no los preguntan', async () => {
    await unoNuevo();
    expect(screen.queryByText('¿Qué días?')).toBeNull();
    frecuencia('Cada mes');
    expect(screen.queryByText('¿Qué días?')).toBeNull();
  });

  it('cada semana empieza en el de hoy, y se le pueden sumar otros', async () => {
    await unoNuevo();
    frecuencia('Cada semana');
    expect(elegidos()).toEqual(['Miércoles']);
    tocar('Lunes');
    expect(elegidos()).toEqual(['Lunes', 'Miércoles']);
    // Quitarlos todos no deja una semana sin ninguno.
    tocar('Lunes', 'Miércoles');
    expect(elegidos()).toEqual(['Miércoles']);
    tocar('Viernes', 'Domingo', 'Miércoles');
    await guardar();

    await screen.findByText('Leer');
    expect(await configuracion()).toEqual([['weekly', { dias: [5, 7] }]]);
    // Y en la lista se lee cuáles son.
    expect(await screen.findByText('Cada viernes y domingo')).toBeTruthy();
    fireEvent.press(await screen.findByRole('button', { name: 'Leer' }));
    fireEvent.press(await screen.findByRole('button', { name: 'Editar hábito' }));
    await screen.findByText('¿Qué días?');
    expect(elegidos()).toEqual(['Viernes', 'Domingo']);
  });

  it('a mi manera, sin elegir ninguno, vale cualquiera', async () => {
    await unoNuevo();
    frecuencia('A mi manera');
    expect(elegidos()).toEqual([]);
    expect(screen.getByText('Si no eliges ninguno, vale cualquier día.')).toBeTruthy();
    fireEvent(screen.getByLabelText('Recordármelo'), 'valueChange', true);
    expect(await screen.findByText('Cada día, 08:00')).toBeTruthy();
    tocar('Sábado');
    expect(await screen.findByText('Cada sábado, 08:00')).toBeTruthy();
    expect(screen.queryByText(/Si no eliges ninguno/)).toBeNull();
  });

  it('si al final es cada día, los que se eligieron no siguen mandando', async () => {
    await unoNuevo();
    frecuencia('A mi manera');
    tocar('Sábado');
    frecuencia('Cada día');
    await guardar();
    await screen.findByText('Leer');
    expect(await configuracion()).toEqual([['daily', { dias: [] }]]);
  });
});

describe('al llegar desde un aviso', () => {
  const NO_ESTA = 'Eso ya no está disponible.';
  const idDe = async (titulo: string): Promise<string> => {
    const { habitos: guardados } = await crearRepositorioHabitos({
      ...sincronizacion,
      usuarioId: USUARIO,
      claveHabito: () => claveDeDominio('habito'),
      claveHash: () => clavesDerivadas().claveHash,
    }).listar();
    return guardados.find((uno) => uno.titulo === titulo)?.id ?? '';
  };
  const abierto = (titulo: string) => screen.findByRole('header', { name: titulo });

  it('se abre el suyo, listo para marcarlo, aunque hubiera otro abierto', async () => {
    montar();
    await crearHabito('Leer');
    await crearHabito('Orar');
    await pulsar('Leer');
    await abierto('Leer');

    await llegar({ clave: await idDe('Orar') });
    await abierto('Orar');
    fireEvent.press(
      await screen.findByRole('checkbox', { name: habitos.hechoHoy, checked: false }),
    );
    expect(
      await screen.findByRole('checkbox', { name: habitos.hechoHoy, checked: true }),
    ).toBeTruthy();

    // Tocar otra vez el del primero también.
    await llegar({ clave: await idDe('Leer') });
    await abierto('Leer');
  });

  it('si se está escribiendo en otro no se cierra, y se abre al acabar con él', async () => {
    montar();
    await crearHabito('Leer');
    const leer = await idDe('Leer');
    await nuevo('Orar');

    await llegar({ clave: leer });
    const campo = screen.getByLabelText(habitos.campoTitulo);
    expect(campo.props.value).toBe('Orar');
    // Borrarlo para escribirlo mejor no es haber acabado.
    fireEvent.changeText(campo, '');
    fireEvent.changeText(screen.getByLabelText(habitos.campoTitulo), 'Orar al levantarme');
    await guardar();
    await abierto('Leer');

    // Una sola vez: al cerrarlo se queda la lista, con los dos.
    await pulsar('Volver');
    expect(await screen.findByRole('button', { name: 'Orar al levantarme' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Leer' })).toBeTruthy();
  });

  it('si solo estaba abierto el formulario, sí', async () => {
    montar();
    await crearHabito('Leer');
    await pulsar('Leer');
    await pulsar(habitos.editar);
    await screen.findByLabelText(habitos.campoTitulo);

    await llegar({ clave: await idDe('Leer') });

    await screen.findByRole('checkbox', { name: habitos.hechoHoy });
  });

  it('si ya no existe se dice sin contar cuál era, y los demás siguen ahí', async () => {
    montar();
    await crearHabito('Leer');
    expect(screen.queryByText(NO_ESTA)).toBeNull();

    await llegar({ clave: '3f2504e0-4f89-41d3-9a0c-0305e82c3301' });

    expect(await screen.findByText(NO_ESTA)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Leer' })).toBeTruthy();
  });

  it('quien lo borra ya sabe que no está, y no se le dice', async () => {
    montar();
    await crearHabito('Leer');
    await llegar({ clave: await idDe('Leer') });
    await pulsar(habitos.editar);
    await pulsar(habitos.eliminar);

    await screen.findByText(habitos.sinHabitos);
    expect(screen.queryByText(NO_ESTA)).toBeNull();
  });
});

describe('contar cómo fue', () => {
  beforeEach(() => {
    fingirHoy('2026-12-28T15:00:00.000Z');
  });
  afterEach(() => jest.useRealTimers());

  const HOY = habitos.comoFue.hoy;
  const escribir = async (texto: string): Promise<void> => {
    fireEvent.changeText(await screen.findByLabelText(habitos.comoFue.campo), texto);
    await guardar();
  };

  it('solo se ofrece de lo hecho, y queda con su día, cifrado', async () => {
    montar();
    await crearHabito('Leer');
    await pulsar('Leer');
    await screen.findByRole('checkbox', { name: habitos.hechoHoy });
    expect(boton(HOY)).toBeNull();

    fireEvent.press(screen.getByRole('checkbox', { name: habitos.hechoHoy }));
    await pulsar(HOY);
    await escribir('El salmo del pastor');

    expect(await screen.findByText('El salmo del pastor')).toBeTruthy();
    // Ya está contado: se sigue desde él.
    expect(boton(HOY)).toBeNull();
    const guardados = await sincronizacion.almacen.listar('habit_logs');
    expect(guardados).toHaveLength(1);
    expect(JSON.stringify(guardados)).not.toContain('pastor');

    await pulsar(habitos.hoy);
    expect((await screen.findByLabelText(habitos.comoFue.campo)).props.value).toBe(
      'El salmo del pastor',
    );
  });

  it('también del día que se acaba de tocar en el calendario', async () => {
    montar();
    await crearHabito('Leer');
    await pulsar('Leer');
    fireEvent.press(
      await screen.findByRole('button', { name: 'Domingo, 27 de diciembre de 2026' }),
    );

    await pulsar('¿Cómo fue el 27 de diciembre?');
    // La fecha entera, donde cabe.
    expect(await screen.findByText('27 de diciembre de 2026')).toBeTruthy();
    await escribir('Con toda la familia');

    expect(await screen.findByText('Con toda la familia')).toBeTruthy();
  });

  it('quitar el día y volver a ponerlo no pierde lo escrito', async () => {
    montar();
    await crearHabito('Leer');
    await pulsar('Leer');
    const deHoyMismo = (checked: boolean) =>
      screen.findByRole('checkbox', { name: habitos.hechoHoy, checked });
    fireEvent.press(await deHoyMismo(false));
    await pulsar(HOY);
    await escribir('El salmo del pastor');

    fireEvent.press(await deHoyMismo(true));
    await esperarQueSeVaya(() => screen.queryByText('El salmo del pastor'));
    fireEvent.press(await deHoyMismo(false));

    expect(await screen.findByText('El salmo del pastor')).toBeTruthy();
  });

  it('salir a medias no lo pierde', async () => {
    montar();
    await crearHabito('Leer');
    await pulsar('Leer');
    fireEvent.press(await screen.findByRole('checkbox', { name: habitos.hechoHoy }));
    await pulsar(HOY);
    fireEvent.changeText(await screen.findByLabelText(habitos.comoFue.campo), 'A medias');
    await act(async () => montada.unmount());

    montar();
    await pulsar('Leer');
    await pulsar(HOY);
    expect((await screen.findByLabelText(habitos.comoFue.campo)).props.value).toBe('A medias');
  });
});

describe('para quien empieza', () => {
  it('una idea se toca y ya está escrita, y se puede cambiar', async () => {
    montar();
    await pulsar(habitos.ideas.gracias);

    const campo = await screen.findByLabelText(habitos.campoTitulo);
    expect(campo.props.value).toBe(habitos.ideas.gracias);
    expect(
      screen.getByRole('button', { name: 'Categoría: Gratitud', selected: true }),
    ).toBeTruthy();
    // Con algo escrito ya no hacen falta, y vuelven si se borra.
    expect(boton(habitos.ideas.salmo)).toBeNull();
    fireEvent.changeText(campo, '');
    expect(boton(habitos.ideas.salmo)).toBeTruthy();
  });

  it('a quien está corrigiendo uno no se le proponen', async () => {
    montar();
    await crearHabito('Leer');
    await pulsar('Leer');
    await pulsar(habitos.editar);
    fireEvent.changeText(await screen.findByLabelText(habitos.campoTitulo), '');

    expect(boton(habitos.ideas.salmo)).toBeNull();
  });
});

describe('la lista, por grupos', () => {
  it('con todos para hoy no hay encabezados; en pausa se va al suyo', async () => {
    montar();
    await crearHabito('Leer');
    await crearHabito('Orar');
    expect(screen.queryByRole('header', { name: habitos.grupos.hoy })).toBeNull();

    await pulsar('Orar');
    await pulsar(habitos.pausar);
    await screen.findByRole('button', { name: habitos.retomar });
    await llegar({ clave: 'x' });

    expect(await screen.findByRole('header', { name: habitos.grupos.hoy })).toBeTruthy();
    expect(screen.getByRole('header', { name: habitos.grupos.enPausa })).toBeTruthy();
  });

  it('cuando lo de hoy está hecho, se dice; mientras falte algo, nada', async () => {
    montar();
    await crearHabito('Leer');
    await crearHabito('Orar');
    await marcarHoy('Leer');
    await queEste('Leer', true);
    expect(screen.queryByText(habitos.loDeHoyEsta)).toBeNull();

    await marcarHoy('Orar');
    expect(await screen.findByText(habitos.loDeHoyEsta)).toBeTruthy();
  });
});

describe('por un tiempo', () => {
  beforeEach(() => {
    fingirHoy('2026-12-28T15:00:00.000Z');
  });
  afterEach(() => jest.useRealTimers());

  it('se le pone un último día, y al pasar se puede seguir sin fecha', async () => {
    montar();
    await nuevo('Ayunar');
    fireEvent.press(screen.getByLabelText(new RegExp(`^${habitos.campoHasta}`)));
    await pulsar('Miércoles, 30 de diciembre de 2026');
    await guardar();
    await pulsar('Ayunar');
    expect(await screen.findByText(/Hasta el 30 de diciembre de 2026/)).toBeTruthy();
    await act(async () => montada.unmount());

    fingirHoy('2026-12-31T15:00:00.000Z');
    montar();
    expect(await screen.findByRole('header', { name: habitos.grupos.terminados })).toBeTruthy();
    expect(screen.queryByRole('checkbox')).toBeNull();
    await pulsar('Ayunar');
    expect(await screen.findByText(/Era hasta el 30 de diciembre de 2026/)).toBeTruthy();

    await pulsar(habitos.retomar);
    expect(await screen.findByRole('checkbox', { name: habitos.hechoHoy })).toBeTruthy();
    expect(screen.queryByText(/30 de diciembre de 2026/)).toBeNull();
  });
});
