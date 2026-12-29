// Recorrido del módulo completo, con el cifrado real: pantalla → hook → caso
// de uso → repositorio → base local → motor.
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { ProveedorNotificaciones } from '@modules/notificaciones/services/contextoNotificaciones';
import { crearSincronizacionDePrueba } from '@modules/sincronizacion/__tests__/sincronizacionDePrueba';

import {
  ProveedorSincronizacion,
  type Sincronizacion,
} from '@modules/sincronizacion/services/contextoSincronizacion';
import { crearAlmacenEnMemoria } from '@shared/database/almacenEnMemoria';
import {
  bloquear,
  inicializarCuenta,
  olvidarDispositivo,
} from '@shared/services/keys/servicioClaves';
import {
  crearServidorEnMemoria,
  type ServidorEnMemoria,
} from '@shared/services/sync/__tests__/servidorEnMemoria';
import type { PorSeguir } from '@shared/navigation/tipos';
import { fingirHoy } from '@shared/testing/fingirHoy';
import { esperarQueSeVaya } from '@shared/testing/desaparicion';
import { elegirDia } from '@shared/testing/calendario';
import { diaDe, fechaLegible } from '@shared/i18n/fechas';
import { puertoDePrueba } from '@shared/services/notificaciones/__tests__/puertoDePrueba';
import { crearServicioNotificaciones } from '@shared/services/notificaciones/servicioNotificaciones';
import { renderizar } from '@shared/testing/renderizar';
import { llaveDePrueba } from '@shared/testing/llave';

import { OracionContenedor } from '../screens/OracionContenedor';

/** El interruptor de avisos del Perfil, y su silencio. */
const mockPerfil = { ajustes: {} as object };
jest.mock('@modules/perfil/hooks/usePerfil', () => ({
  useAjustes: () => ({ data: mockPerfil.ajustes }),
  useCopiaEnLaNube: () => ({ encendida: true, soloConWifi: false }),
  useGuardarAjustes: () => ({ error: null, reset: () => undefined, mutate: () => undefined }),
}));
const AJUSTES = {
  notificaciones: true,
  detalleNotificacion: 'generico',
  silencioDesde: 22 * 60,
  silencioHasta: 7 * 60,
  maxEspiritualesAlDia: 3,
  maxResumenesAlDia: 1,
  maxPromocionalesALaSemana: 1,
  aceptaPromocionales: false,
};

const USUARIO = 'usuario-1';
const HOY = new Date().toISOString();
let servidor: ServidorEnMemoria;
let sincronizacion: Sincronizacion;
let telefono: ReturnType<typeof puertoDePrueba>;

beforeEach(async () => {
  bloquear();
  await olvidarDispositivo();
  await inicializarCuenta({ usuarioId: USUARIO, llave: llaveDePrueba() });

  mockPerfil.ajustes = AJUSTES;
  telefono = puertoDePrueba('sinDecidir');
  const almacen = crearAlmacenEnMemoria();
  servidor = crearServidorEnMemoria();
  sincronizacion = crearSincronizacionDePrueba({
    almacen,
    usuarioId: USUARIO,
    remoto: servidor,
    dispositivoId: 'dispositivo-1',
  });
});

// Siempre la misma: con otra, el proveedor empezaría de cero.
const construir = async () => sincronizacion;

const alLeer = jest.fn();
beforeEach(() => alLeer.mockClear());

const modulo = (porSeguir?: PorSeguir) => (
  <ProveedorSincronizacion usuarioId={USUARIO} dispositivoId="dispositivo-1" construir={construir}>
    <ProveedorNotificaciones servicio={crearServicioNotificaciones(telefono.puerto)}>
      <OracionContenedor porSeguir={porSeguir} alLeer={alLeer} />
    </ProveedorNotificaciones>
  </ProveedorSincronizacion>
);

const montar = () => renderizar(modulo());

async function escribirPeticion(titulo: string, personas = ''): Promise<void> {
  fireEvent.press(await screen.findByRole('button', { name: 'Nueva petición' }));
  fireEvent.changeText(await screen.findByLabelText(/Por qué quieres orar/), titulo);
  if (personas.length > 0) {
    fireEvent.changeText(screen.getByLabelText('Personas'), personas);
  }
  fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));
}

describe('recordármela', () => {
  const encender = async (titulo = 'Por el viaje'): Promise<void> => {
    fireEvent.press(await screen.findByRole('button', { name: 'Nueva petición' }));
    fireEvent.changeText(await screen.findByLabelText(/Por qué quieres orar/), titulo);
    fireEvent(screen.getByLabelText('Recordármelo'), 'valueChange', true);
  };
  const pulsar = (name: string): void => void fireEvent.press(screen.getByRole('button', { name }));

  it('se pide el permiso después de guardar, y al abrirla sigue puesto', async () => {
    montar();
    await encender();
    expect(await screen.findByText('Te avisaremos cada día a las 08:00.')).toBeTruthy();
    // Para qué es, antes de que el teléfono pregunte.
    expect(screen.getByText(/Solo lo usamos para los recordatorios que pongas tú/)).toBeTruthy();

    pulsar('¿Cuándo?: Algunos días');
    pulsar('¿Qué días?: Jueves');
    expect(await screen.findByText('Te avisaremos cada jueves a las 08:00.')).toBeTruthy();
    pulsar('¿Qué días?: Lunes');
    fireEvent.changeText(screen.getByLabelText('¿A qué hora?'), '20:30');
    expect(
      await screen.findByText('Te avisaremos los días que elegiste, a las 20:30.'),
    ).toBeTruthy();
    expect(telefono.telefono.preguntas).toBe(0);
    pulsar('Guardar');

    fireEvent.press(await screen.findByRole('button', { name: 'Por el viaje' }));
    expect(telefono.telefono.preguntas).toBe(1);
    expect((await screen.findByLabelText('¿A qué hora?')).props.value).toBe('20:30');
    expect(
      ['Lunes', 'Martes', 'Jueves'].map(
        (dia) =>
          screen.getByRole('button', { name: `¿Qué días?: ${dia}` }).props.accessibilityState
            .selected,
      ),
    ).toEqual([true, false, true]);
  });

  it('un día concreto, elegido en el calendario', async () => {
    const manana = diaDe(new Date(Date.now() + 86_400_000).toISOString());
    montar();
    await encender();
    pulsar('¿Cuándo?: Un día concreto');
    // Sin elegirlo no se guarda: no sonaría nunca.
    pulsar('Guardar');
    expect(await screen.findByText('Elige qué día quieres el recordatorio.')).toBeTruthy();

    elegirDia('¿Qué día?', manana);
    expect(
      await screen.findByText(
        `Te avisaremos una sola vez: el ${fechaLegible(manana, 'es')} a las 08:00.`,
      ),
    ).toBeTruthy();
    pulsar('Guardar');
    expect(await screen.findByRole('button', { name: 'Por el viaje' })).toBeTruthy();
  });

  it('si ese momento ya ha pasado, lo dice', async () => {
    fingirHoy('2026-09-05T18:00:00.000Z');
    montar();
    await encender();
    pulsar('¿Cuándo?: Un día concreto');
    elegirDia('¿Qué día?', '2026-09-05');
    expect(await screen.findByText(/El momento de ese aviso ya ha pasado/)).toBeTruthy();
    expect(screen.queryByText(/Te avisaremos/)).toBeNull();
    // Y no se pide un permiso que no serviría de nada.
    pulsar('Guardar');
    expect(await screen.findByRole('button', { name: 'Por el viaje' })).toBeTruthy();
    expect(telefono.telefono.preguntas).toBe(0);
    jest.useRealTimers();
  });

  it('de la respondida no se avisa, y al reactivarla vuelve el que tenía', async () => {
    montar();
    await encender();
    fireEvent.changeText(screen.getByLabelText('¿A qué hora?'), '9:15');
    pulsar('Guardar');
    fireEvent.press(await screen.findByRole('button', { name: 'Por el viaje' }));
    fireEvent.press(await screen.findByRole('button', { name: 'Marcar como respondida' }));
    await screen.findByRole('button', { name: 'Volver a activar' });
    expect(screen.queryByLabelText('Recordármelo')).toBeNull();
    // Corregirla no lo toca.
    fireEvent.changeText(screen.getByLabelText('Personas'), 'Ana');
    pulsar('Guardar');

    fireEvent.press(await screen.findByRole('button', { name: 'Por el viaje' }));
    fireEvent.press(await screen.findByRole('button', { name: 'Volver a activar' }));
    fireEvent.press(await screen.findByRole('button', { name: 'Por el viaje' }));
    expect((await screen.findByLabelText('¿A qué hora?')).props.value).toBe('09:15');
  });

  it('se puede apagar', async () => {
    montar();
    await encender();
    pulsar('Guardar');
    fireEvent.press(await screen.findByRole('button', { name: 'Por el viaje' }));
    fireEvent(await screen.findByLabelText('Recordármelo'), 'valueChange', false);
    pulsar('Guardar');
    fireEvent.press(await screen.findByRole('button', { name: 'Por el viaje' }));
    expect((await screen.findByLabelText('Recordármelo')).props.value).toBe(false);
  });

  it('tocar el aviso la abre; si ya no existe, lo dice y no abre una vacía', async () => {
    const vista = montar();
    await escribirPeticion('Por el viaje');
    await screen.findByRole('button', { name: 'Por el viaje' });
    const [guardada] = await sincronizacion.almacen.listar('prayers');

    vista.rerender(modulo({ clave: guardada!.id }));
    expect((await screen.findByLabelText(/Por qué quieres orar/)).props.value).toBe('Por el viaje');

    fireEvent.press(screen.getByRole('button', { name: 'Volver' }));
    vista.rerender(modulo({ clave: 'borrada' }));
    expect(await screen.findByText('Eso ya no está disponible.')).toBeTruthy();
    expect(screen.queryByLabelText(/Por qué quieres orar/)).toBeNull();
    fireEvent.press(screen.getByRole('button', { name: 'Volver' }));
    expect(await screen.findByRole('button', { name: 'Por el viaje' })).toBeTruthy();
  });
});

describe('vida de una petición', () => {
  it('se escribe y aparece sin pasar por la red', async () => {
    montar();

    await escribirPeticion('Por la salud de Marta', 'Marta Ruiz');

    expect(await screen.findByText('Por la salud de Marta')).toBeTruthy();
    expect(servidor.filas()).toHaveLength(0);
  });

  it('al sincronizar, el servidor no ve el título ni los nombres', async () => {
    montar();
    await escribirPeticion('Por la salud de Marta', 'Marta Ruiz');
    await screen.findByText('Por la salud de Marta');

    await sincronizacion.motor.sincronizar();

    const crudo = JSON.stringify(servidor.filas());
    expect(servidor.filas()).toHaveLength(1);
    expect(crudo).not.toContain('Marta');
    expect(crudo).not.toContain('salud de');
  });

  it('marcarla respondida no la hace desaparecer', async () => {
    montar();
    await escribirPeticion('Por el trabajo de Luis');
    fireEvent.press(await screen.findByRole('button', { name: 'Por el trabajo de Luis' }));

    fireEvent.press(await screen.findByRole('button', { name: 'Marcar como respondida' }));

    // Se sigue en ella, con el día, y en la lista también está. Es lo que después
    // alimenta el memorial: sin el recorrido, una respuesta es un dato suelto.
    expect(await screen.findByText(`Respondida el ${fechaLegible(HOY, 'es')}`)).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Volver' }));
    expect(await screen.findByText('Por el trabajo de Luis')).toBeTruthy();
    expect(await screen.findByText('Respondida')).toBeTruthy();
  });

  it('una petición respondida se puede volver a activar', async () => {
    montar();
    await escribirPeticion('Por mi familia');
    fireEvent.press(await screen.findByRole('button', { name: 'Por mi familia' }));
    fireEvent.press(await screen.findByRole('button', { name: 'Marcar como respondida' }));
    fireEvent.press(await screen.findByRole('button', { name: 'Volver a activar' }));

    expect(await screen.findByText(/Activa/)).toBeTruthy();
  });

  it('la categoría se puede quitar', async () => {
    montar();
    fireEvent.press(await screen.findByRole('button', { name: 'Nueva petición' }));
    fireEvent.changeText(await screen.findByLabelText(/Por qué quieres orar/), 'Por mi familia');
    fireEvent.press(screen.getByRole('button', { name: 'Categoría: Familia' }));
    fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));
    expect(await screen.findByText('Familia')).toBeTruthy();

    fireEvent.press(await screen.findByRole('button', { name: 'Por mi familia' }));
    fireEvent.press(await screen.findByRole('button', { name: 'Categoría: Sin categoría' }));
    fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));

    expect(await screen.findByRole('button', { name: 'Nueva petición' })).toBeTruthy();
    await esperarQueSeVaya(() => screen.queryByText('Familia'));
  });

  it('no deja guardar una petición sin decir por qué', async () => {
    montar();
    fireEvent.press(await screen.findByRole('button', { name: 'Nueva petición' }));

    fireEvent.press(await screen.findByRole('button', { name: 'Guardar' }));

    expect(await screen.findByText('Escribe por qué quieres orar.')).toBeTruthy();
  });

  it('eliminar la retira de la lista pero la deja en la papelera', async () => {
    montar();
    await escribirPeticion('Para borrar');
    fireEvent.press(await screen.findByRole('button', { name: 'Para borrar' }));

    fireEvent.press(await screen.findByRole('button', { name: 'Eliminar' }));

    await esperarQueSeVaya(() => screen.queryByText('Para borrar'));
    const registros = await sincronizacion.almacen.listar('prayers', { incluirEliminados: true });
    expect(registros[0]?.eliminadoEn).not.toBeNull();
  });
});

// Avances: el punto 6 del recorrido end-to-end obligatorio (Documento 14).
//
// Sin ellos, una oración respondida es un interruptor. Con ellos es una
// historia, y es lo que después da sentido a un memorial.
describe('pasajes de la Biblia', () => {
  const JUAN = { libro: 'JHN', capitulo: 3, versiculoInicio: 16, versiculoFin: null };
  const boton = (name: string) => screen.queryByRole('button', { name });
  const pulsar = async (name: string) =>
    void fireEvent.press(await screen.findByRole('button', { name }));
  const apuntar = async (texto: string) =>
    void fireEvent.changeText(await screen.findByLabelText('Añadir un pasaje'), texto);
  const nueva = async () => {
    montar();
    await pulsar('Nueva petición');
    fireEvent.changeText(await screen.findByLabelText(/Por qué quieres orar/), 'Por el viaje');
  };
  const abrirla = async () => {
    await pulsar('Por el viaje');
    await screen.findByLabelText('Añadir un pasaje');
  };

  it('se ofrece el que se escribe, y al añadirlo se puede leer', async () => {
    await nueva();
    await apuntar('juan 3:16');
    await pulsar('Añadir Juan 3:16');

    expect(screen.getByLabelText('Añadir un pasaje').props.value).toBe('');
    await pulsar('Juan 3:16');
    expect(alLeer).toHaveBeenCalledWith(JUAN);
    // Lo escrito sigue ahí para cuando se vuelva.
    expect(screen.getByLabelText(/Por qué quieres orar/).props.value).toBe('Por el viaje');

    await apuntar('juan 3:16');
    expect(boton('Añadir Juan 3:16')).toBeNull();
    await apuntar('');
    await pulsar('Guardar');
    await abrirla();
    expect(boton('Juan 3:16')).toBeTruthy();

    await pulsar('Quitar Juan 3:16');
    await pulsar('Guardar');
    await abrirla();
    expect(boton('Juan 3:16')).toBeNull();
  });

  it('con la tecla de aceptar se añade, si solo puede ser uno', async () => {
    await nueva();
    const aceptar = () =>
      fireEvent(screen.getByLabelText('Añadir un pasaje'), 'submitEditing', { nativeEvent: {} });
    await apuntar('ju 1');
    aceptar();
    expect(boton('Quitar Juan 1')).toBeNull();
    expect(boton('Añadir Judas 1')).toBeTruthy();
    await apuntar('juan 1');
    aceptar();
    expect(await screen.findByRole('button', { name: 'Quitar Juan 1' })).toBeTruthy();
  });

  it('el que se escribió sin añadirlo se guarda igual', async () => {
    await nueva();
    await apuntar('Juan 3:16');
    await pulsar('Guardar');
    await abrirla();
    expect(boton('Juan 3:16')).toBeTruthy();
  });

  it('si no se sabe cuál es, se dice y no se pierde nada', async () => {
    await nueva();
    await apuntar('el del domingo');
    await pulsar('Guardar');

    expect(await screen.findByText(/No sabemos qué pasaje es/)).toBeTruthy();
    expect(screen.getByLabelText('Añadir un pasaje').props.value).toBe('el del domingo');
    expect(screen.getByLabelText(/Por qué quieres orar/).props.value).toBe('Por el viaje');
  });
});

describe('avances de una petición', () => {
  const abrir = async (titulo: string) => {
    await escribirPeticion(titulo);
    fireEvent.press(await screen.findByRole('button', { name: titulo }));
  };

  it('se anotan y quedan visibles en la propia petición', async () => {
    montar();
    await abrir('Por el trabajo de mi hermana');

    fireEvent.changeText(
      await screen.findByLabelText('¿Qué ha pasado?'),
      'La han llamado para una segunda entrevista.',
    );
    fireEvent.press(screen.getByRole('button', { name: 'Guardar el avance' }));

    expect(await screen.findByText('La han llamado para una segunda entrevista.')).toBeTruthy();
  });

  it('anotar uno no cierra la petición: se sigue en ella', async () => {
    montar();
    await abrir('Sigo aquí');

    fireEvent.changeText(await screen.findByLabelText('¿Qué ha pasado?'), 'Algo pasó');
    fireEvent.press(screen.getByRole('button', { name: 'Guardar el avance' }));
    await screen.findByText('Algo pasó');

    // El campo del título sigue en pantalla: no se ha vuelto a la lista.
    expect(screen.getByLabelText('¿Por qué quieres orar?')).toBeTruthy();
  });

  it('el campo se limpia solo cuando quedó guardado', async () => {
    montar();
    await abrir('Otra');

    const campo = await screen.findByLabelText('¿Qué ha pasado?');
    fireEvent.changeText(campo, 'Un avance');
    fireEvent.press(screen.getByRole('button', { name: 'Guardar el avance' }));

    await waitFor(() => expect(screen.getByLabelText('¿Qué ha pasado?').props.value).toBe(''));
  });

  it('el estado vacío no reprocha no haber anotado nada', async () => {
    montar();
    await abrir('Recién creada');

    expect(await screen.findByText('Todavía no has anotado nada sobre esta oración.')).toBeTruthy();
  });

  it('el servidor no ve el texto del avance', async () => {
    montar();
    await abrir('Privada');

    fireEvent.changeText(
      await screen.findByLabelText('¿Qué ha pasado?'),
      'Los resultados salieron limpios.',
    );
    fireEvent.press(screen.getByRole('button', { name: 'Guardar el avance' }));
    await screen.findByText('Los resultados salieron limpios.');

    await sincronizacion.motor.sincronizar();

    const crudo = JSON.stringify(servidor.filas());
    expect(crudo).not.toContain('resultados');
    // Sí ve de qué petición cuelga: lo necesita para ordenarlos sin descifrar.
    expect(crudo).toContain('prayer_updates');
  });

  it('creando una petición nueva no se ofrecen avances', async () => {
    // No hay a qué colgarlos mientras la petición no existe.
    montar();
    fireEvent.press(await screen.findByRole('button', { name: 'Nueva petición' }));
    await screen.findByLabelText(/Por qué quieres orar/);

    expect(screen.queryByLabelText('¿Qué ha pasado?')).toBeNull();
  });
});

describe('de una oración respondida al Memorial', () => {
  const pulsar = async (name: string) =>
    fireEvent.press(await screen.findByRole('button', { name }));
  const memoriales = () => sincronizacion.almacen.listar('memorials');

  async function responder(titulo = 'Por el trabajo de Luis') {
    await escribirPeticion(titulo, 'Luis Gómez');
    await pulsar(titulo);
    await pulsar('Marcar como respondida');
  }

  it('lleva el título, las personas y el día, y deja el relato por contar', async () => {
    montar();
    await responder();
    await pulsar('Guardarla en tu Memorial');

    expect((await screen.findByLabelText('¿Qué pasó?')).props.value).toBe('Por el trabajo de Luis');
    expect(screen.getByLabelText('Personas (separadas por comas)').props.value).toBe('Luis Gómez');
    expect(screen.getByLabelText('Cuéntalo con tus palabras').props.value).toBe('');
    expect(screen.getByText('Nació de una oración que marcaste respondida.')).toBeTruthy();
    expect(screen.getByRole('button', { name: new RegExp(fechaLegible(HOY, 'es')) })).toBeTruthy();
  });

  it('al guardarlo se vuelve a la oración, y desde ella se abre ese y no otro', async () => {
    montar();
    await responder();
    await pulsar('Guardarla en tu Memorial');
    fireEvent.changeText(
      await screen.findByLabelText('Cuéntalo con tus palabras'),
      'Lo llamaron ayer.',
    );
    await pulsar('Guardar');

    await pulsar('Verla en tu Memorial');
    expect((await screen.findByLabelText('Cuéntalo con tus palabras')).props.value).toBe(
      'Lo llamaron ayer.',
    );
    fireEvent.changeText(screen.getByLabelText('¿Qué pasó?'), 'Luis tiene trabajo');
    await pulsar('Guardar');

    expect(await screen.findByRole('button', { name: 'Verla en tu Memorial' })).toBeTruthy();
    const [peticion] = await sincronizacion.almacen.listar('prayers');
    const guardados = await memoriales();
    expect(guardados.map(({ metadatos }) => metadatos.prayer_id)).toEqual([peticion?.id]);
  });

  it('cancelar vuelve a la oración sin guardar nada', async () => {
    montar();
    await responder();
    await pulsar('Guardarla en tu Memorial');
    await screen.findByLabelText('¿Qué pasó?');
    await pulsar('Cancelar');

    expect(await screen.findByRole('button', { name: 'Guardarla en tu Memorial' })).toBeTruthy();
    expect(await memoriales()).toEqual([]);
  });

  it('cada oración tiene el suyo', async () => {
    montar();
    await responder();
    await pulsar('Guardarla en tu Memorial');
    await screen.findByLabelText('¿Qué pasó?');
    await pulsar('Guardar');
    await screen.findByRole('button', { name: 'Verla en tu Memorial' });
    await pulsar('Volver');

    await responder('Por el viaje');

    expect(await screen.findByRole('button', { name: 'Guardarla en tu Memorial' })).toBeTruthy();
  });

  it('solo se ofrece si está respondida', async () => {
    montar();
    await escribirPeticion('Por mi familia');
    await pulsar('Por mi familia');
    await screen.findByRole('button', { name: 'Archivar' });
    expect(screen.queryByText(/Memorial/)).toBeNull();

    await pulsar('Archivar');
    await pulsar('Por mi familia');
    await screen.findByRole('button', { name: 'Volver a activar' });
    expect(screen.queryByText(/Memorial/)).toBeNull();
    expect(screen.queryByText(/Respondida el/)).toBeNull();
  });

  it('lo que se dijo de no guardar no sigue en los campos', async () => {
    montar();
    await escribirPeticion('Por mi familia');
    await pulsar('Por mi familia');
    fireEvent.changeText(await screen.findByLabelText('Detalles'), 'Mejor no');
    await pulsar('Marcar como respondida');
    await pulsar('Salir sin guardar');

    await screen.findByText(/Respondida el/);
    await waitFor(() => expect(screen.getByLabelText('Detalles').props.value).toBe(''));
  });

  it('con el memorial a medio escribir, abrir otra oración no lo cierra', async () => {
    const { rerender } = montar();
    await escribirPeticion('Por el viaje');
    await screen.findByRole('button', { name: 'Por el viaje' });
    const [{ id } = { id: '' }] = await sincronizacion.almacen.listar('prayers');
    await responder();
    await pulsar('Guardarla en tu Memorial');
    await screen.findByLabelText('¿Qué pasó?');

    fireEvent.changeText(screen.getByLabelText('Cuéntalo con tus palabras'), 'Lo llamaron');
    rerender(modulo({ clave: id }));

    expect(screen.getByLabelText('Cuéntalo con tus palabras').props.value).toBe('Lo llamaron');

    // Sin nada escrito sí: solo se estaba mirando.
    fireEvent.changeText(screen.getByLabelText('Cuéntalo con tus palabras'), '');
    rerender(modulo({ clave: id }));
    expect((await screen.findByLabelText('¿Por qué quieres orar?')).props.value).toBe(
      'Por el viaje',
    );
  });
});
