// Grabar y escuchar en el formulario del que cuelgan, por pantalla.
//
// Con el almacén, el motor y el cifrado de verdad, y el teléfono y su disco de mentira. Lo
// que hace falta saber es que lo grabado acaba con los demás adjuntos se pare como se pare,
// y que por el camino no se queda sin cifrar en ninguna parte.
import { NavigationContext } from '@react-navigation/native';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import type { ComponentProps, ReactElement } from 'react';
import { AccessibilityInfo, AppState, Linking, type AppStateStatus } from 'react-native';

import { DiarioContenedor } from '@modules/diario/screens/DiarioContenedor';
import { MemorialContenedor } from '@modules/memorial/screens/MemorialContenedor';
import { ProveedorNotificaciones } from '@modules/notificaciones/services/contextoNotificaciones';
import { OracionContenedor } from '@modules/oracion/screens/OracionContenedor';
import { crearSincronizacionDePrueba } from '@modules/sincronizacion/__tests__/sincronizacionDePrueba';
import {
  ProveedorSincronizacion,
  type Sincronizacion,
} from '@modules/sincronizacion/services/contextoSincronizacion';
import es from '@shared/i18n/locales/es.json';
import {
  bloquear,
  claveDeDominio,
  clavesDerivadas,
  desbloquear,
  inicializarCuenta,
  olvidarDispositivo,
} from '@shared/services/keys/servicioClaves';
import { puertoDePrueba } from '@shared/services/notificaciones/__tests__/puertoDePrueba';
import { crearServicioNotificaciones } from '@shared/services/notificaciones/servicioNotificaciones';
import { registrarActividad, ultimaActividadMs } from '@shared/services/seguridad/actividad';
import {
  crearServidorEnMemoria,
  type ServidorEnMemoria,
} from '@shared/services/sync/__tests__/servidorEnMemoria';
import { useEstadoSesion } from '@shared/state/estadoSesion';
import { simularBotonAtras } from '@shared/testing/botonAtras';
import { esperarQueSeVaya } from '@shared/testing/desaparicion';
import { averias, disco, dondePone, vaciarDisco } from '@shared/testing/discoEnMemoria';
import { llaveDePrueba } from '@shared/testing/llave';
import { renderizar } from '@shared/testing/renderizar';
import {
  elReproductor,
  laGrabadora,
  reiniciarTelefono,
  telefono,
} from '@shared/testing/telefonoConAudio';

import { MAXIMO_SEGUNDOS } from '../models/notaDeVoz';
import { crearRepositorioArchivos } from '../repositories/repositorioArchivos';
import { TIPO_ARCHIVO } from '../use-cases/adjuntosDe';

jest.mock('expo-file-system', () => jest.requireActual('@shared/testing/discoEnMemoria'));

const { archivos, diario, oracion, errores } = es;
const { voz } = archivos;
const USUARIO = 'usuario-1';
const VOZ = 'mi voz sin cifrar';
const GRABAR = archivos.origen.voz;

const oyentes = new Set<(estado: AppStateStatus) => void>();
const pasarA = async (estado: AppStateStatus): Promise<void> => {
  await act(async () => {
    Object.assign(AppState, { currentState: estado });
    for (const oyente of [...oyentes]) oyente(estado);
  });
};

let servidor: ServidorEnMemoria;
let sobresClaves: Awaited<ReturnType<typeof inicializarCuenta>>['sobresClaves'];
let sincronizacion: Sincronizacion;
const abrirSesion = (): void =>
  useEstadoSesion
    .getState()
    .abrirSesion({ id: USUARIO, correo: 'marta@ejemplo.invalid' }, 'dispositivo-1');

beforeEach(async () => {
  bloquear();
  await olvidarDispositivo(USUARIO);
  ({ sobresClaves } = await inicializarCuenta({ usuarioId: USUARIO, llave: llaveDePrueba() }));
  abrirSesion();
  oyentes.clear();
  Object.assign(AppState, { currentState: 'active' });
  jest.mocked(AppState.addEventListener).mockImplementation((_tipo, oyente) => {
    const avisar = oyente as (estado: AppStateStatus) => void;
    oyentes.add(avisar);
    return { remove: () => void oyentes.delete(avisar) } as ReturnType<
      typeof AppState.addEventListener
    >;
  });
  vaciarDisco();
  reiniciarTelefono();
  servidor = crearServidorEnMemoria();
  sincronizacion = crearSincronizacionDePrueba({ usuarioId: USUARIO, remoto: servidor });
});
afterAll(() => useEstadoSesion.getState().cerrarSesion());

const conTodo = (pantalla: ReactElement) => (
  <ProveedorSincronizacion
    usuarioId={USUARIO}
    dispositivoId="dispositivo-1"
    construir={async () => sincronizacion}
    sincronizarEnSegundoPlano={false}
  >
    {pantalla}
  </ProveedorSincronizacion>
);
const montar = (pantalla: ReactElement = <DiarioContenedor />) => renderizar(conTodo(pantalla));

const pulsar = async (nombre: string | RegExp): Promise<void> => {
  const boton = await screen.findByRole('button', { name: nombre });
  await act(async () => void fireEvent.press(boton));
};
const escribir = async (etiqueta: string | RegExp, texto: string): Promise<void> =>
  void fireEvent.changeText(await screen.findByLabelText(etiqueta), texto);
const fichas = (opciones?: { incluirEliminados: boolean }) =>
  sincronizacion.almacen.listar(TIPO_ARCHIVO, opciones);
const hoja = (titulo: string) => screen.findByRole('header', { name: titulo });
const laNota = (nombre = voz.nota) => screen.findByRole('button', { name: nombre });
/** Lo que tarde en llegar a donde tenga que llegar. */
const alMirar = async (comprobar: () => void): Promise<void> => {
  await waitFor(comprobar, { interval: 50 });
};

async function empezar(): Promise<void> {
  await pulsar(GRABAR);
  await hoja(voz.grabando);
}
async function grabar(segundos = 65): Promise<void> {
  await empezar();
  laGrabadora().lleva(segundos);
}
async function entradaConNota(): Promise<void> {
  montar();
  await pulsar(diario.escribir);
  await escribir('Título', 'La despedida');
  await escribir(/Qué quieres recordar/, 'Fuimos al mar.');
  await grabar();
  await pulsar(voz.parar);
  await laNota();
}

describe('grabar', () => {
  it('se para, y está en la entrada con lo que dura; también al volver a abrirla', async () => {
    await entradaConNota();
    expect(screen.getByText('1 minuto y 5 segundos')).toBeTruthy();
    expect(screen.queryByText(voz.cortada)).toBeNull();

    await pulsar('Guardar');
    await pulsar('La despedida');

    expect(await laNota()).toBeTruthy();
    const [entrada] = await sincronizacion.almacen.listar('journal_entries');
    expect((await fichas()).map(({ metadatos }) => metadatos)).toEqual([
      expect.objectContaining({
        owner_type: 'journal',
        owner_id: entrada?.id,
        mime_type: 'audio/m4a',
        file_size_bytes: VOZ.length,
        upload_status: 'pending',
      }),
    ]);
  });

  it('se ve lo que se lleva, y lo dice el lector de pantalla', async () => {
    const decir = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
    montar();
    await pulsar(diario.escribir);
    await empezar();
    expect(decir).toHaveBeenLastCalledWith(voz.grabando);
    expect(screen.getByText('Hasta 20 minutos. Se guarda cifrada.')).toBeTruthy();

    laGrabadora().lleva(65);
    expect(await screen.findByText('1:05')).toBeTruthy();
    expect(screen.getByRole('timer').props.accessibilityLabel).toBe(
      'Tiempo grabado: 1 minuto y 5 segundos',
    );
    laGrabadora().lleva(MAXIMO_SEGUNDOS - 30);
    expect(await screen.findByText(voz.acabando)).toBeTruthy();

    await pulsar(voz.parar);
    await laNota();
    expect(decir).toHaveBeenLastCalledWith(voz.guardada);
  });

  it('también en una petición y en un memorial', async () => {
    const avisos = crearServicioNotificaciones(puertoDePrueba().puerto);
    const enOracion = (props: ComponentProps<typeof OracionContenedor> = {}) => (
      <ProveedorNotificaciones servicio={avisos}>
        <OracionContenedor {...props} />
      </ProveedorNotificaciones>
    );
    const nuevoEn = async (
      { rerender }: ReturnType<typeof montar>,
      titulo: string,
      pantalla: ReactElement,
    ) => {
      await screen.findByRole('header', { name: titulo });
      await act(async () => rerender(conTodo(pantalla)));
    };
    const enLaOracion = montar(enOracion());
    await nuevoEn(enLaOracion, oracion.titulo, enOracion({ porSeguir: { clave: 'nuevo' } }));
    await escribir(oracion.campoTitulo, 'Por el viaje de Julián');
    await grabar();
    await pulsar(voz.parar);
    await laNota();
    await pulsar('Guardar');
    // Aquí ya no se escribe, pero se puede oír.
    await pulsar(/^Por el viaje/);
    await pulsar(voz.nota);
    await pulsar(voz.escuchar);
    await alMirar(() => expect(elReproductor().playing).toBe(true));
    enLaOracion.unmount();

    await nuevoEn(
      montar(<MemorialContenedor />),
      es.memorial.titulo,
      <MemorialContenedor porSeguir={{ clave: 'nuevo' }} />,
    );
    await grabar();
    await pulsar(voz.parar);
    await laNota();

    expect((await fichas()).map(({ metadatos }) => metadatos.owner_type).sort()).toEqual([
      'memorial',
      'prayer',
    ]);
  });

  it('con dos, se sabe cuál es cuál', async () => {
    montar();
    await pulsar(diario.escribir);
    await grabar();
    await pulsar(voz.parar);
    await laNota();
    telefono.voz = 'otra cosa que dije';
    await grabar(9);
    await pulsar(voz.parar);

    expect(await laNota('Nota de voz 2 de 2')).toBeTruthy();
    expect(screen.getByText('9 segundos')).toBeTruthy();
  });

  it('mientras se habla no se bloquea por no tocar la pantalla', async () => {
    montar();
    await pulsar(diario.escribir);
    await empezar();
    registrarActividad(1);

    await alMirar(() => expect(ultimaActividadMs()).toBeGreaterThan(1));
  });
});

describe('si tarda en empezar y mientras tanto se abre otra cosa, se ve que se está grabando', () => {
  /** Lo que tarda, por ejemplo, con unos auriculares sin cable. */
  const pulsarGrabarDespacio = async (): Promise<() => Promise<void>> => {
    const { setAudioModeAsync } = jest.requireMock<{ setAudioModeAsync: jest.Mock }>('expo-audio');
    let seguir = (): void => undefined;
    setAudioModeAsync.mockImplementationOnce(() => new Promise<void>((ya) => (seguir = ya)));
    await pulsar(GRABAR);
    return () => act(async () => seguir());
  };

  it('otra nota', async () => {
    await entradaConNota();
    const empieza = await pulsarGrabarDespacio();
    await pulsar(voz.nota);
    await empieza();

    expect(await hoja(voz.grabando)).toBeTruthy();
    expect(telefono.grabadora?.isRecording).toBe(true);
  });

  it('«Enlazar sermón»', async () => {
    montar();
    await pulsar(diario.escribir);
    const empieza = await pulsarGrabarDespacio();
    await pulsar(es.sermones.enlace.enlazar);
    await empieza();

    expect(await hoja(voz.grabando)).toBeTruthy();
  });

  it('elegir una petición, en el Memorial', async () => {
    const { rerender } = montar(<MemorialContenedor />);
    await hoja(es.memorial.titulo);
    await act(async () => rerender(conTodo(<MemorialContenedor porSeguir={{ clave: 'nuevo' }} />)));
    const empieza = await pulsarGrabarDespacio();
    await pulsar(es.memorial.peticion.elegir);
    await empieza();

    expect(await hoja(voz.grabando)).toBeTruthy();
  });
});

describe('arrepentirse', () => {
  it('si ya hay algo se pregunta, y mientras tanto se sigue grabando', async () => {
    montar();
    await pulsar(diario.escribir);
    await grabar(30);
    await pulsar(voz.descartar);
    expect(screen.getByText(voz.pregunta)).toBeTruthy();
    expect(laGrabadora().isRecording).toBe(true);

    await pulsar(voz.seguir);
    expect(screen.queryByText(voz.pregunta)).toBeNull();
    await pulsar(voz.descartar);
    await pulsar(voz.descartar);

    await esperarQueSeVaya(() => screen.queryByRole('header', { name: voz.grabando }));
    await alMirar(() => expect(disco.size).toBe(0));
    expect(laGrabadora().isRecording).toBe(false);
    expect(await fichas({ incluirEliminados: true })).toHaveLength(0);
  });

  it('el aspa y el botón de atrás preguntan igual, y no cierran el formulario', async () => {
    const atras = simularBotonAtras();
    montar();
    await pulsar(diario.escribir);
    await escribir('Título', 'La despedida');
    await grabar(30);

    await atras.pulsar();
    expect(screen.getByText(voz.pregunta)).toBeTruthy();
    // Otra vez atrás es dejar la pregunta, no contestar que sí.
    await atras.pulsar();
    expect(screen.queryByText(voz.pregunta)).toBeNull();
    // Detrás está el aspa del formulario, que ahora no se puede tocar.
    await act(async () => {
      fireEvent.press(screen.getAllByRole('button', { name: es.comun.cerrar }).at(-1)!);
    });
    expect(screen.getByText(voz.pregunta)).toBeTruthy();
    await pulsar(voz.descartar);

    expect(await screen.findByDisplayValue('La despedida')).toBeTruthy();
    expect(await fichas()).toHaveLength(0);
  });

  it('sin nada que perder no se pregunta', async () => {
    montar();
    await pulsar(diario.escribir);
    await empezar();
    await pulsar(voz.descartar);

    await esperarQueSeVaya(() => screen.queryByRole('header', { name: voz.grabando }));
    expect(disco.size).toBe(0);
  });

  it('parar nada más empezar no deja una nota vacía, y se dice', async () => {
    montar();
    await pulsar(diario.escribir);
    await empezar();
    await pulsar(voz.parar);

    expect(await screen.findByText(errores.archivos.grabacionVacia)).toBeTruthy();
    expect(await fichas()).toHaveLength(0);
  });
});

describe('el permiso', () => {
  it('se pide al tocar, y no antes', async () => {
    const { requestRecordingPermissionsAsync: pedir } =
      jest.requireMock<typeof import('expo-audio')>('expo-audio');
    montar();
    await pulsar(diario.escribir);
    await screen.findByRole('button', { name: GRABAR });
    expect(pedir).not.toHaveBeenCalled();

    await empezar();
    expect(pedir).toHaveBeenCalledTimes(1);
  });

  it('si se negó, se explica y se ofrece ir a los ajustes', async () => {
    const ajustes = jest.spyOn(Linking, 'openSettings').mockResolvedValue(undefined);
    telefono.permiso = false;
    montar();
    await pulsar(diario.escribir);
    await pulsar(GRABAR);

    expect(await screen.findByText(errores.archivos.sinMicrofono)).toBeTruthy();
    expect(telefono.grabadora).toBeNull();
    await pulsar(voz.abrirAjustes);
    expect(ajustes).toHaveBeenCalledTimes(1);

    // Ya dado, se puede volver a intentar.
    telefono.permiso = true;
    await pulsar(voz.entendido);
    expect(screen.queryByText(errores.archivos.sinMicrofono)).toBeNull();
    await empezar();
  });

  it('no empieza hasta que se vuelve a la aplicación', async () => {
    montar();
    await pulsar(diario.escribir);
    Object.assign(AppState, { currentState: 'inactive' });
    await pulsar(GRABAR);
    expect(telefono.grabadora).toBeNull();

    await pasarA('active');

    await hoja(voz.grabando);
    expect(laGrabadora().isRecording).toBe(true);
  });

  it('si al volver se ha bloqueado, no se graba nada', async () => {
    montar();
    await pulsar(diario.escribir);
    Object.assign(AppState, { currentState: 'background' });
    await pulsar(GRABAR);
    await act(async () => useEstadoSesion.getState().bloquear());

    await pasarA('active');

    expect(telefono.grabadora).toBeNull();
  });

  it('en una llamada se dice que ahora no se puede', async () => {
    telefono.enLlamada = true;
    montar();
    await pulsar(diario.escribir);
    await pulsar(GRABAR);

    expect(await screen.findByText(errores.archivos.sinGrabar)).toBeTruthy();
    expect(screen.queryByRole('button', { name: voz.abrirAjustes })).toBeNull();
    expect(disco.size).toBe(0);
  });
});

describe('cuando se para sin que nadie toque nada, lo grabado se guarda y se dice', () => {
  const seDiceYEsta = async (mensaje: string): Promise<void> => {
    await hoja(voz.guardada);
    expect(screen.getByText(mensaje)).toBeTruthy();
    await pulsar(voz.entendido);
    expect(screen.queryByText(mensaje)).toBeNull();
    expect(await laNota()).toBeTruthy();
  };
  beforeEach(async () => {
    montar();
    await pulsar(diario.escribir);
  });

  it('al llegar al máximo', async () => {
    await grabar(MAXIMO_SEGUNDOS - 0.2);
    // Lo justo para que se haya mirado una vez antes de llegar.
    await screen.findByText('19:59');
    laGrabadora().lleva(MAXIMO_SEGUNDOS);

    await seDiceYEsta(voz.completa);
    expect(screen.getByText('20 minutos')).toBeTruthy();
    expect(laGrabadora().maximo).toBe(MAXIMO_SEGUNDOS);
  });

  it.each(['inactive', 'background'] as const)('al dejar de verse la aplicación: %s', async (a) => {
    await grabar();
    await pasarA(a);
    expect(laGrabadora().isRecording).toBe(false);

    await pasarA('active');

    await seDiceYEsta(voz.cortada);
    expect(disco.size).toBe(0);
  });

  it('sin esperar a que se vuelva: el sistema puede cerrarla antes', async () => {
    await grabar(600);
    // Android para los temporizadores de lo que queda detrás. Aquí no hay quien los siga.
    const parados = jest.spyOn(global, 'setTimeout').mockReturnValue(0 as never);
    await pasarA('background');
    await act(async () => {
      for (let turno = 0; turno < 300; turno += 1) await new Promise(setImmediate);
    });
    parados.mockRestore();

    expect(disco.size).toBe(0);
    expect(await fichas()).toHaveLength(1);
  });

  it('con una llamada, que en el iPhone no avisa', async () => {
    await grabar();
    await screen.findByText('1:05');
    laGrabadora().isRecording = false;

    await seDiceYEsta(voz.cortada);
  });

  it('al bloquearse: espera a que se abra, y no deja copia mientras tanto', async () => {
    await grabar();
    await act(async () => {
      bloquear();
      useEstadoSesion.getState().bloquear();
    });
    await alMirar(() => expect(disco.size).toBe(0));
    expect(laGrabadora().isRecording).toBe(false);
    expect(await fichas()).toHaveLength(0);

    await act(async () => {
      await desbloquear(USUARIO, sobresClaves);
      abrirSesion();
    });

    await seDiceYEsta(voz.cortada);
  });

  it('y lo dice el lector de pantalla', async () => {
    const decir = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
    await grabar();
    await pasarA('inactive');
    await screen.findByText(voz.cortada);

    expect(decir).toHaveBeenLastCalledWith(voz.cortada);
  });
});

describe('si no se puede guardar', () => {
  const FALLO =
    'No hemos podido guardarlo en el teléfono. Mira si queda espacio y prueba de nuevo.';
  const sinSitio = () =>
    jest
      .spyOn(sincronizacion.almacenamientoLocal, 'escribir')
      .mockRejectedValueOnce(new Error('no queda sitio'));

  it('se dice, no se pierde y se puede volver a intentar', async () => {
    montar();
    await pulsar(diario.escribir);
    await grabar();
    sinSitio();
    await pulsar(voz.parar);

    expect(await screen.findByText(FALLO)).toBeTruthy();
    await hoja(voz.sinGuardar);
    // En memoria, y no en un archivo sin cifrar.
    expect(disco.size).toBe(0);
    await pulsar(es.comun.reintentar);

    expect(await laNota()).toBeTruthy();
    expect(screen.queryByText(FALLO)).toBeNull();
  });

  it('o descartarlo, con la misma pregunta', async () => {
    montar();
    await pulsar(diario.escribir);
    await grabar();
    sinSitio();
    await pulsar(voz.parar);
    await screen.findByText(FALLO);

    await pulsar(voz.descartar);
    expect(screen.getByText(voz.pregunta)).toBeTruthy();
    await pulsar(es.comun.cancelar);
    await pulsar(voz.descartar);
    await pulsar(voz.descartar);

    await esperarQueSeVaya(() => screen.queryByRole('header', { name: voz.sinGuardar }));
    expect(await fichas()).toHaveLength(0);
  });

  it('una grabación que el teléfono ha estropeado se dice', async () => {
    montar();
    await pulsar(diario.escribir);
    await grabar();
    await screen.findByText('1:05');
    laGrabadora().stop = async () => {
      throw new Error('estado');
    };
    await pulsar(voz.parar);

    expect(await screen.findByText(errores.archivos.grabacionRota)).toBeTruthy();
    expect(disco.size).toBe(0);
  });
});

describe('con el formulario a medias', () => {
  it('si se cierra la pantalla grabando, al retomarlo la nota está', async () => {
    const { unmount } = montar();
    await pulsar(diario.escribir);
    await grabar();
    // El sistema cierra la pantalla: nadie ha decidido nada.
    unmount();
    await alMirar(() => expect(disco.size).toBe(0));
    await waitFor(async () => {
      expect(await fichas()).toHaveLength(1);
      expect(await sincronizacion.almacen.listarBorradores()).toHaveLength(1);
    });

    montar();
    await pulsar(diario.escribir);
    expect(await laNota()).toBeTruthy();
  });

  it('una nota sola ya es algo que se perdería; si se sale sin guardar, se retira', async () => {
    montar();
    await pulsar(diario.escribir);
    await grabar();
    await pulsar(voz.parar);
    await laNota();

    await pulsar(es.comun.cerrar);
    await pulsar('Salir sin guardar');

    await waitFor(async () => expect(await fichas()).toHaveLength(0));
    expect(await fichas({ incluirEliminados: true })).toHaveLength(1);
  });
});

describe('escuchar', () => {
  const abrirla = async (): Promise<void> => {
    await entradaConNota();
    await pulsar(voz.nota);
    await hoja(voz.nota);
  };
  const sonando = async (): Promise<void> => {
    await abrirla();
    await pulsar(voz.escuchar);
    await screen.findByRole('button', { name: voz.pausar });
  };

  it('suena lo que se grabó, se pausa y se sigue', async () => {
    await abrirla();
    // Antes de pedirlo no hay copia, y ya se sabe lo que dura.
    expect(disco.size).toBe(0);
    expect(screen.getByText('0:00 de 1:05')).toBeTruthy();
    await pulsar(voz.escuchar);
    await screen.findByRole('button', { name: voz.pausar });
    expect(dondePone(VOZ)).toEqual([elReproductor().uri]);

    await act(async () => elReproductor().vaPor(7));
    expect(screen.getByText('0:07 de 1:05')).toBeTruthy();
    expect(screen.getByLabelText('7 segundos de 1 minuto y 5 segundos')).toBeTruthy();
    await pulsar(voz.pausar);
    expect(elReproductor().playing).toBe(false);
    await pulsar(voz.escuchar);
    expect(elReproductor()).toMatchObject({ playing: true, currentTime: 7 });
  });

  it('adelanta y atrasa quince segundos, también antes de empezar', async () => {
    await abrirla();
    await pulsar(voz.adelantar);
    expect(screen.getByText('0:15 de 1:05')).toBeTruthy();
    await pulsar(voz.escuchar);
    await screen.findByRole('button', { name: voz.pausar });
    expect(elReproductor().currentTime).toBe(15);

    await pulsar(voz.adelantar);
    expect(elReproductor().currentTime).toBe(30);
    await pulsar(voz.atrasar);
    await pulsar(voz.atrasar);
    await pulsar(voz.atrasar);
    expect(elReproductor().currentTime).toBe(0);
  });

  it('al terminar vuelve al principio y no queda copia', async () => {
    await sonando();
    await act(async () => elReproductor().vaPor(64));
    await act(async () => elReproductor().termina());

    expect(screen.getByRole('button', { name: voz.escuchar })).toBeTruthy();
    expect(screen.getByText('0:00 de 1:05')).toBeTruthy();
    expect(disco.size).toBe(0);
    await pulsar(voz.escuchar);
    expect(await screen.findByRole('button', { name: voz.pausar })).toBeTruthy();
  });

  it('al cerrarlo deja de sonar y no queda copia', async () => {
    await sonando();
    await act(async () => {
      fireEvent.press(screen.getAllByRole('button', { name: es.comun.cerrar }).at(-1)!);
    });

    expect(elReproductor().playing).toBe(false);
    await alMirar(() => expect(disco.size).toBe(0));
  });

  it.each([
    ['al bloquearse', async () => act(async () => useEstadoSesion.getState().bloquear())],
    ['al salir de la aplicación', async () => pasarA('background')],
  ])('%s se calla y no queda copia; después sigue por donde iba', async (_, irse) => {
    await sonando();
    await act(async () => elReproductor().vaPor(20));

    await irse();

    expect(elReproductor().playing).toBe(false);
    expect(disco.size).toBe(0);
    await act(async () => abrirSesion());
    await pasarA('active');
    expect(screen.getByText('0:20 de 1:05')).toBeTruthy();
    await pulsar(voz.escuchar);
    await screen.findByRole('button', { name: voz.pausar });
    expect(elReproductor().currentTime).toBe(20);
  });

  it('bajar el centro de control para subir el volumen no la corta', async () => {
    await sonando();
    await pasarA('inactive');

    expect(elReproductor().playing).toBe(true);
  });

  it('si se bloquea mientras se abre, no llega a sonar', async () => {
    await abrirla();
    let soltar: () => void = () => undefined;
    const { leer } = sincronizacion.almacenamientoLocal;
    jest.spyOn(sincronizacion.almacenamientoLocal, 'leer').mockImplementationOnce(async (ruta) => {
      await new Promise<void>((seguir) => (soltar = seguir));
      return leer(ruta);
    });
    await pulsar(voz.escuchar);
    await alMirar(() => expect(sincronizacion.almacenamientoLocal.leer).toHaveBeenCalled());
    await act(async () => useEstadoSesion.getState().bloquear());
    await act(async () => soltar());

    expect(telefono.reproductor).toBeNull();
    expect(disco.size).toBe(0);
  });

  it('un formato que el teléfono no conoce se dice, y se puede seguir guardando fuera', async () => {
    telefono.voz = 'formato raro';
    await abrirla();
    await pulsar(voz.escuchar);

    expect(await screen.findByText(errores.archivos.noSuena)).toBeTruthy();
    expect(disco.size).toBe(0);
    expect(
      screen.getByRole('button', { name: archivos.guardarCopia }).props.accessibilityState,
    ).toMatchObject({ disabled: false });
  });

  it('si no se puede descifrar o no cabe, también', async () => {
    await abrirla();
    averias.sinSitio = true;
    await pulsar(voz.escuchar);
    expect(await screen.findByText(errores.archivos.ilegible)).toBeTruthy();
    expect(disco.size).toBe(0);

    averias.sinSitio = false;
    await pulsar(voz.escuchar);
    expect(await screen.findByRole('button', { name: voz.pausar })).toBeTruthy();
    expect(screen.queryByText(errores.archivos.ilegible)).toBeNull();
  });
});

describe('en otra pestaña', () => {
  let delante: boolean;
  const avisar = new Set<() => void>();
  const navegacion = {
    isFocused: () => delante,
    getState: () => ({ type: 'tab' }),
    addListener: (_evento: string, oyente: () => void) => {
      avisar.add(oyente);
      return () => avisar.delete(oyente);
    },
  } as unknown as ComponentProps<typeof NavigationContext.Provider>['value'];
  const cambiarDePestana = async (): Promise<void> => {
    delante = false;
    await act(async () => avisar.forEach((oyente) => oyente()));
  };
  beforeEach(async () => {
    delante = true;
    avisar.clear();
    montar(
      <NavigationContext.Provider value={navegacion}>
        <DiarioContenedor />
      </NavigationContext.Provider>,
    );
    await pulsar(diario.escribir);
    await grabar();
  });

  it('no se sigue grabando sin que se vea', async () => {
    await cambiarDePestana();

    expect(laGrabadora().isRecording).toBe(false);
    await waitFor(async () => expect(await fichas()).toHaveLength(1));
  });

  it('ni sonando', async () => {
    await pulsar(voz.parar);
    await pulsar(voz.nota);
    await pulsar(voz.escuchar);
    await alMirar(() => expect(elReproductor().playing).toBe(true));

    await cambiarDePestana();

    expect(elReproductor().playing).toBe(false);
    expect(disco.size).toBe(0);
  });
});

it('ni en el teléfono, ni en lo que se sube, queda nada sin cifrar', async () => {
  await entradaConNota();
  await pulsar(voz.nota);
  await pulsar(voz.escuchar);
  await screen.findByRole('button', { name: voz.pausar });
  await act(async () => elReproductor().termina());
  await act(async () => {
    fireEvent.press(screen.getAllByRole('button', { name: es.comun.cerrar }).at(-1)!);
  });
  await pulsar('Guardar');
  await screen.findByText('La despedida');

  const { motor, almacen, almacenamientoLocal: local, almacenamientoRemoto } = sincronizacion;
  const subir = jest.spyOn(almacenamientoRemoto, 'subir');
  await motor.sincronizar();
  await crearRepositorioArchivos({
    motor,
    almacen,
    local,
    remoto: almacenamientoRemoto,
    usuarioId: USUARIO,
    claveMedios: () => claveDeDominio('medios'),
    claveEnvoltorio: () => clavesDerivadas().claveEnvoltorio,
    claveHash: () => clavesDerivadas().claveHash,
  }).subirPendientes();

  expect(disco.size).toBe(0);
  const [{ metadatos } = { metadatos: {} as Record<string, unknown> }] = await fichas();
  const enElTelefono = await local.leer(String(metadatos.storage_path));
  const [[{ contenido: subido }] = [{ contenido: null }]] = subir.mock.calls;
  for (const guardado of [enElTelefono, subido]) {
    expect(guardado?.length).toBeGreaterThan(VOZ.length);
    expect(Buffer.from(guardado ?? []).includes(VOZ)).toBe(false);
  }
  // Cuánto habla alguien tampoco se sabe desde fuera.
  const filas = JSON.stringify(servidor.filas());
  expect(filas).toContain('audio/m4a');
  expect(filas).not.toMatch(/segundos/);
});
