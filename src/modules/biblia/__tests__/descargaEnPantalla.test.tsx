// Descargar la Biblia, desde la pantalla: ofrecerlo, ver cómo va, leer sin conexión y
// quitarla. La red es de mentira; la base local y el cifrado, no.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { getNetworkStateAsync, NetworkStateType } from 'expo-network';

import { crearSincronizacionDePrueba } from '@modules/sincronizacion/__tests__/sincronizacionDePrueba';
import {
  ProveedorSincronizacion,
  type Sincronizacion,
} from '@modules/sincronizacion/services/contextoSincronizacion';
import { configuracion } from '@shared/constants/configuracion';
import { guardarCopia } from '@shared/database/copiaDeCuenta';
import { ErrorApp } from '@shared/errores/erroresApp';
import es from '@shared/i18n/locales/es.json';
import {
  bloquear,
  inicializarCuenta,
  olvidarDispositivo,
} from '@shared/services/keys/servicioClaves';
import { crearServidorEnMemoria } from '@shared/services/sync/__tests__/servidorEnMemoria';
import { useEstadoSesion } from '@shared/state/estadoSesion';
import {
  demasiadoPequenos,
  interactivosDe,
  sinNombre,
  sinRol,
} from '@shared/testing/accesibilidad';
import { esperarQueSeVaya } from '@shared/testing/desaparicion';
import { llaveDePrueba } from '@shared/testing/llave';
import { renderizar } from '@shared/testing/renderizar';

import { BibliaContenedor } from '../screens/BibliaContenedor';
import { BibliaAlDia } from '../services/BibliaAlDia';

const USUARIO = 'usuario-1';
const { biblia, comun, errores } = es;
const { descarga, traducciones } = biblia;
const UNA = 'Traducción t1';
const de = (clave: string, nombre: string) => `${clave}: ${nombre}`;
const DESCARGAR = de(descarga.descargar, UNA);
/** Solo está en las que ya han llegado enteras. */
const QUITAR = de(descarga.quitar, UNA);

const mockPeticion = jest.fn();
jest.mock('@shared/services/supabase/rest', () => ({
  crearClienteRest: () => ({
    peticion: (parametros: unknown) => mockPeticion(parametros),
    comoError: () => new Error('no se usa'),
  }),
}));

const sinRed = () =>
  new ErrorApp({
    codigo: 'RED_NO_DISPONIBLE',
    categoria: 'conectividad',
    claveMensaje: 'errores.sinConexion',
    puedeReintentarse: true,
  });

const traduccion = (id: string, cambio: Record<string, unknown> = {}) => ({
  id,
  code: id,
  name: `Traducción ${id}`,
  language_code: 'es',
  offline_available: true,
  ...cambio,
});
/** Cuatro capítulos entre los tres libros. */
const CAPITULOS: Readonly<Record<string, number>> = { RUT: 2, OBA: 1, JUD: 1 };

/** Lo que hay publicado, y si contesta. */
const fuera = {
  traducciones: [traduccion('t1')],
  hayRed: true,
};

/** Los libros que no llegan todavía. */
const retenidos = new Map<string, Promise<void>>();
/** Deja un libro sin llegar. Lo que devuelve lo suelta. */
function retener(libro: string): () => void {
  let soltar = (): void => undefined;
  const llegada = new Promise<void>((listo) => (soltar = listo));
  retenidos.set(libro, llegada);
  return () => {
    retenidos.delete(libro);
    soltar();
  };
}
const pedidos = (que: string) =>
  mockPeticion.mock.calls.filter(([{ ruta }]) => (ruta as string).includes(que)).length;

async function contestar({ ruta }: { ruta: string }) {
  const valor = (campo: string) => new RegExp(`${campo}=eq\\.([^&]+)`).exec(ruta)?.[1];
  const responder = (filas: readonly unknown[]) => ({ estado: 200, codigo: null, filas });
  if (!fuera.hayRed) throw sinRed();
  if (ruta.includes('bible_translations')) {
    const id = /[&?]id=eq\.([^&]+)/.exec(ruta)?.[1];
    return responder(fuera.traducciones.filter((una) => id === undefined || una.id === id));
  }
  if (ruta.includes('bible_books')) {
    return responder(
      Object.entries(CAPITULOS).map(([codigo, capitulos], orden) => ({
        book_code: codigo,
        book_name: `Libro ${codigo}`,
        testament: 'antiguo',
        book_order: orden,
        chapter_count: capitulos,
      })),
    );
  }
  const libro = valor('book_code') ?? '';
  const capitulo = valor('chapter_number');
  await retenidos.get(libro);
  if (!fuera.hayRed) throw sinRed();
  return responder(
    Array.from({ length: CAPITULOS[libro] ?? 0 }, (_, i) => i + 1)
      .filter((numero) => capitulo === undefined || numero === Number(capitulo))
      .map((numero) => ({
        book_code: libro,
        chapter_number: numero,
        verse_number: 1,
        verse_text: `Ejemplo ${valor('translation_id')} ${libro} ${numero}.`,
      })),
  );
}

let sincronizacion: Sincronizacion;
const ajustes = (cambio: Record<string, unknown> = {}) =>
  guardarCopia('ajustes', USUARIO, {
    fila: { cloud_backup_enabled: true, wifi_only_downloads: false, ...cambio },
    cambios: {},
  });

beforeEach(async () => {
  bloquear();
  await olvidarDispositivo(USUARIO);
  await inicializarCuenta({ usuarioId: USUARIO, llave: llaveDePrueba() });
  sincronizacion = crearSincronizacionDePrueba({
    usuarioId: USUARIO,
    remoto: crearServidorEnMemoria(),
  });
  Object.assign(fuera, { traducciones: [traduccion('t1')], hayRed: true });
  retenidos.clear();
  mockPeticion.mockReset().mockImplementation(contestar);
  await ajustes();
  jest.replaceProperty(configuracion.descargas, 'esperaMs', 1);
  useEstadoSesion.getState().abrirSesion({ id: USUARIO, correo: 'a@ejemplo.invalid' }, 'd-1');
});

afterEach(() => {
  jest.restoreAllMocks();
  act(() => useEstadoSesion.getState().cerrarSesion());
});

const montar = (pantalla = <BibliaContenedor />) =>
  renderizar(
    <ProveedorSincronizacion
      usuarioId={USUARIO}
      dispositivoId="d-1"
      construir={async () => sincronizacion}
      sincronizarEnSegundoPlano={false}
    >
      {pantalla}
    </ProveedorSincronizacion>,
  );
const pulsar = async (nombre: string): Promise<void> => {
  const boton = await screen.findByRole('button', { name: nombre });
  await act(async () => void fireEvent.press(boton));
};
const abrirRut = async (): Promise<void> => {
  await pulsar(biblia.antiguoTestamento);
  await pulsar('Libro RUT');
};
const boton = (nombre: string) => screen.queryByRole('button', { name: nombre });
const unRato = (ms = 60) => act(async () => new Promise((listo) => setTimeout(listo, ms)));
const textosGuardados = async (id = 't1') =>
  (await sincronizacion.almacen.listarDescargas(`bible_verses:${id}`)).length;
const progreso = () => screen.getByRole('progressbar').props.accessibilityValue.now;

/** «En pausa 1 de 3 libros». */
const vaPor = (libros: number, como: 'enMarcha' | 'enPausa' | 'fallida' | 'esperaWifi') =>
  `${descarga[como]} ${libros} de 3 libros`;
/** Desde la portada, a la lista de traducciones. */
const irALaLista = () => pulsar(biblia.traducciones.cambiar.replace('{{nombre}}', UNA));
const entera = (nombre = UNA) =>
  screen.findByRole('button', { name: de(descarga.quitar, nombre) }, { timeout: 3_000 });
async function descargar(): Promise<void> {
  await irALaLista();
  await pulsar(DESCARGAR);
}
async function yaDescargada(): Promise<void> {
  const { unmount } = montar();
  await descargar();
  await entera();
  unmount();
  mockPeticion.mockClear();
}

describe('ofrecerla', () => {
  it('está en la lista de traducciones, y con un toque queda en el teléfono', async () => {
    montar();
    await irALaLista();
    expect(await screen.findByText(traducciones.laQueLees)).toBeTruthy();
    expect(screen.getByText(traducciones.necesitaConexion)).toBeTruthy();
    await pulsar(DESCARGAR);

    expect(await entera()).toBeTruthy();
    expect(await textosGuardados()).toBe(4);
    expect(boton(DESCARGAR)).toBeNull();
    expect(screen.getByText(traducciones.sinConexion)).toBeTruthy();
    for (const malos of [sinNombre, sinRol, demasiadoPequenos]) {
      expect(malos(interactivosDe(screen.UNSAFE_root))).toEqual([]);
    }
  });

  it('si su licencia no lo permite, no se ofrece y se dice que hace falta conexión', async () => {
    fuera.traducciones = [traduccion('t1', { offline_available: false })];
    montar();
    await irALaLista();
    expect(await screen.findByText(traducciones.necesitaConexion)).toBeTruthy();
    expect(boton(DESCARGAR)).toBeNull();
  });

  it('no se baja nada sin pedirlo', async () => {
    montar(
      <>
        <BibliaAlDia />
        <BibliaContenedor />
      </>,
    );
    await irALaLista();
    await screen.findByRole('button', { name: DESCARGAR });
    await unRato();

    expect(pedidos('bible_verses')).toBe(0);
  });

  it('descargar una no la pone a leer', async () => {
    fuera.traducciones = [traduccion('t1'), traduccion('t2')];
    montar();
    await irALaLista();
    await pulsar(de(descarga.descargar, 'Traducción t2'));
    await entera('Traducción t2');
    expect(screen.getByText(traducciones.sinConexion)).toBeTruthy();
    expect(
      screen
        .getAllByRole('radio')
        .filter(({ props }) => props.accessibilityState.checked)
        .map(({ props }) => props.accessibilityLabel),
    ).toEqual([UNA]);
  });
});

describe('mientras llega', () => {
  it('dice cuánto lleva, y se puede leer', async () => {
    const soltar = retener('OBA');
    montar();
    await descargar();

    expect(await screen.findByText(vaPor(1, 'enMarcha'))).toBeTruthy();
    expect(screen.getByText(descarga.enMarchaNota)).toBeTruthy();
    // La mitad de los capítulos, aunque sea un tercio de los libros.
    expect(progreso()).toBe(50);

    await pulsar(comun.volver);
    await abrirRut();
    await pulsar('Capítulo 2');
    expect(await screen.findByText(/Ejemplo t1 RUT 2/)).toBeTruthy();
    // Ese libro ya está aquí: no se vuelve a pedir.
    expect(pedidos('chapter_number=eq.2')).toBe(0);

    await act(async () => soltar());
    await pulsar(comun.volver);
    await pulsar(comun.volver);
    await pulsar(comun.volver);
    await irALaLista();
    expect(await entera()).toBeTruthy();
  });

  it('sigue aunque se salga de la Biblia', async () => {
    const soltar = retener('OBA');
    const { unmount } = montar();
    await descargar();
    await screen.findByText(vaPor(1, 'enMarcha'));
    unmount();

    montar(<BibliaAlDia />);
    await act(async () => soltar());
    await waitFor(async () => expect(await textosGuardados()).toBe(4));
  });

  it('con las dos cosas a la vez, cada libro se pide una sola vez', async () => {
    montar(
      <>
        <BibliaAlDia />
        <BibliaContenedor />
      </>,
    );
    await descargar();
    await entera();

    expect(pedidos('bible_verses')).toBe(3);
  });

  it('se puede cancelar, y preguntan antes', async () => {
    const soltar = retener('OBA');
    montar();
    await descargar();
    await screen.findByText(vaPor(1, 'enMarcha'));

    await pulsar(descarga.cancelar);
    expect(screen.getByText(descarga.preguntaCancelar)).toBeTruthy();
    await pulsar(descarga.cancelarNo);
    expect(screen.queryByText(descarga.preguntaCancelar)).toBeNull();
    expect(screen.getByText(vaPor(1, 'enMarcha'))).toBeTruthy();

    await pulsar(descarga.cancelar);
    await pulsar(descarga.cancelarSi);
    expect(await screen.findByRole('button', { name: DESCARGAR })).toBeTruthy();
    // Lo que estaba llegando ya no se guarda.
    await act(async () => soltar());
    await unRato();
    expect(await textosGuardados()).toBe(0);
    expect(await sincronizacion.almacen.listarDescargas('bible_translations')).toEqual([]);

    // Y si se cambia de idea, se puede volver a pedir.
    await pulsar(DESCARGAR);
    expect(await entera()).toBeTruthy();
  });

  it('un libro que llega justo al cancelar no la trae de vuelta', async () => {
    const soltar = retener('OBA');
    montar();
    await descargar();
    await screen.findByText(vaPor(1, 'enMarcha'));
    const { almacen } = sincronizacion;
    const deVerdad = almacen.quitarDescargas.bind(almacen);
    jest.spyOn(almacen, 'quitarDescargas').mockImplementationOnce(async (cuales) => {
      await deVerdad(cuales);
      soltar();
      await new Promise((listo) => setTimeout(listo, 40));
    });
    await pulsar(descarga.cancelar);
    await pulsar(descarga.cancelarSi);

    expect(await screen.findByRole('button', { name: DESCARGAR })).toBeTruthy();
    expect(await textosGuardados()).toBe(0);
    expect(await almacen.listarDescargas('bible_translations')).toEqual([]);
  });

  it('si acaba con la pregunta abierta, no la confunde con la de quitarla', async () => {
    const soltar = retener('OBA');
    montar();
    await descargar();
    await screen.findByText(vaPor(1, 'enMarcha'));
    await pulsar(descarga.cancelar);
    await act(async () => soltar());

    expect(await entera()).toBeTruthy();
    expect(screen.queryByText(descarga.preguntaQuitar)).toBeNull();
  });

  it('se pueden pedir dos', async () => {
    fuera.traducciones = [traduccion('t1'), traduccion('t2')];
    const soltar = retener('OBA');
    montar();
    await descargar();
    await screen.findByText(vaPor(1, 'enMarcha'));
    await pulsar(de(descarga.descargar, 'Traducción t2'));
    await screen.findByText(vaPor(0, 'enMarcha'));
    await act(async () => soltar());

    expect(await entera()).toBeTruthy();
    expect(await entera('Traducción t2')).toBeTruthy();
    expect(await textosGuardados('t1')).toBe(4);
    expect(await textosGuardados('t2')).toBe(4);
  });
});

describe('si se corta', () => {
  it('queda en pausa, y al volver la red sigue sola desde donde iba', async () => {
    // Entre intento e intento tiene que dar tiempo a ver la pausa.
    jest.replaceProperty(configuracion.descargas, 'insistirMs', 300);
    const soltar = retener('OBA');
    montar();
    await descargar();
    await screen.findByText(vaPor(1, 'enMarcha'));
    fuera.hayRed = false;
    await act(async () => soltar());

    expect(await screen.findByText(vaPor(1, 'enPausa'))).toBeTruthy();
    expect(screen.getByText(descarga.enPausaNota)).toBeTruthy();

    mockPeticion.mockClear();
    fuera.hayRed = true;
    expect(await entera()).toBeTruthy();
    expect(pedidos('book_code=eq.RUT')).toBe(0);
  });

  it('se puede pedir que siga ya', async () => {
    montar();
    await irALaLista();
    await screen.findByRole('button', { name: DESCARGAR });
    fuera.hayRed = false;
    // Pedirla sin red también vale.
    await pulsar(DESCARGAR);
    expect(await screen.findByText(vaPor(0, 'enPausa'))).toBeTruthy();

    fuera.hayRed = true;
    await pulsar(descarga.seguir);
    expect(await entera()).toBeTruthy();
  });

  it('un tropiezo de un momento ni se nota', async () => {
    montar();
    await irALaLista();
    await screen.findByRole('button', { name: DESCARGAR });
    mockPeticion.mockRejectedValueOnce(sinRed());
    await pulsar(DESCARGAR);

    expect(await entera()).toBeTruthy();
    expect(screen.queryByText(descarga.enPausaNota)).toBeNull();
  });

  it('al abrir la aplicación otra vez sigue sin que nadie lo pida', async () => {
    const soltar = retener('OBA');
    const { unmount } = montar();
    await descargar();
    await screen.findByText(vaPor(1, 'enMarcha'));
    unmount();
    soltar();

    montar();
    await irALaLista();
    expect(await entera()).toBeTruthy();
    expect(pedidos('book_code=eq.RUT')).toBe(1);
  });

  it('sin sitio en el teléfono lo dice, y no insiste sola', async () => {
    jest.replaceProperty(configuracion.descargas, 'insistirMs', 20);
    montar();
    await irALaLista();
    await screen.findByRole('button', { name: DESCARGAR });
    const { almacen } = sincronizacion;
    const deVerdad = almacen.guardarDescargas.bind(almacen);
    const lleno = jest.spyOn(almacen, 'guardarDescargas').mockImplementation(async (varias) => {
      if (varias.length > 1) throw new Error('SQLITE_FULL: database or disk is full');
      return deVerdad(varias);
    });
    await pulsar(DESCARGAR);

    expect(await screen.findByText(vaPor(0, 'fallida'))).toBeTruthy();
    expect(screen.getByText(descarga.sinSitio)).toBeTruthy();
    // Volvería a bajar lo mismo, una y otra vez, para nada.
    const pedidas = mockPeticion.mock.calls.length;
    await unRato(100);
    expect(mockPeticion).toHaveBeenCalledTimes(pedidas);

    lleno.mockRestore();
    await pulsar(descarga.seguir);
    expect(await entera()).toBeTruthy();
  });

  it('abierta sin conexión no hay sesión todavía: espera, y no manda a entrar otra vez', async () => {
    montar();
    await irALaLista();
    await screen.findByRole('button', { name: DESCARGAR });
    mockPeticion.mockRejectedValue(
      new ErrorApp({
        codigo: 'SIN_SESION',
        categoria: 'autenticacion',
        claveMensaje: 'errores.autenticacion',
        puedeReintentarse: false,
      }),
    );
    await pulsar(DESCARGAR);

    expect(await screen.findByText(vaPor(0, 'enPausa'))).toBeTruthy();
    expect(screen.queryByText(errores.autenticacion)).toBeNull();
  });
});

describe('cuándo no se usa la red', () => {
  const conDatosMoviles = () =>
    jest
      .mocked(getNetworkStateAsync)
      .mockResolvedValue({ type: NetworkStateType.CELLULAR, isConnected: true });
  afterEach(() =>
    jest
      .mocked(getNetworkStateAsync)
      .mockResolvedValue({ type: NetworkStateType.WIFI, isConnected: true }),
  );

  it('con «usar solo wifi» y datos móviles, espera y lo dice', async () => {
    await ajustes({ wifi_only_downloads: true });
    conDatosMoviles();
    montar();
    await descargar();

    expect(await screen.findByText(vaPor(0, 'esperaWifi'))).toBeTruthy();
    expect(screen.getByText(descarga.esperaWifiNota)).toBeTruthy();
    await unRato();
    expect(pedidos('bible_verses')).toBe(0);
    expect(boton(descarga.seguir)).toBeNull();
  });

  it('con «usar solo wifi» y wifi, se baja', async () => {
    await ajustes({ wifi_only_downloads: true });
    montar();
    await descargar();

    expect(await entera()).toBeTruthy();
  });

  it('con la copia en la nube apagada también: no es contenido suyo', async () => {
    await ajustes({ cloud_backup_enabled: false });
    montar();
    await descargar();

    expect(await entera()).toBeTruthy();
  });

  it('mientras no se sepa qué red quiere usar, no empieza', async () => {
    await olvidarDispositivo('otra');
    await inicializarCuenta({ usuarioId: 'otra', llave: llaveDePrueba() });
    renderizar(
      <ProveedorSincronizacion
        usuarioId="otra"
        dispositivoId="d-1"
        construir={async () => ({ ...sincronizacion, usuarioId: 'otra' })}
        sincronizarEnSegundoPlano={false}
      >
        <BibliaContenedor />
      </ProveedorSincronizacion>,
    );
    await descargar();
    await screen.findByText(/0 de 3 libros/);
    await unRato();

    expect(pedidos('bible_verses')).toBe(0);
  });

  it('al bloquearse para, y al desbloquear sigue', async () => {
    const soltar = retener('OBA');
    montar();
    await descargar();
    await screen.findByText(vaPor(1, 'enMarcha'));
    act(() => useEstadoSesion.getState().bloquear());
    await act(async () => soltar());
    await unRato();
    expect(await textosGuardados()).toBe(2);

    act(() =>
      useEstadoSesion.getState().abrirSesion({ id: USUARIO, correo: 'a@ejemplo.invalid' }, 'd-1'),
    );
    await waitFor(async () => expect(await textosGuardados()).toBe(4));
  });
});

describe('sin conexión', () => {
  it('se busca el libro, se lee y se pasa al siguiente', async () => {
    await yaDescargada();
    fuera.hayRed = false;
    montar();

    await abrirRut();
    await pulsar('Capítulo 2');
    expect(await screen.findByText(/Ejemplo t1 RUT 2/)).toBeTruthy();
    await pulsar(`${biblia.capituloSiguiente}: Libro OBA 1`);
    expect(await screen.findByText(/Ejemplo t1 OBA 1/)).toBeTruthy();
  });

  it('no espera a que la red diga que no', async () => {
    await yaDescargada();
    mockPeticion.mockImplementation(() => new Promise(() => undefined));
    montar();

    expect(await screen.findByRole('button', { name: biblia.antiguoTestamento })).toBeTruthy();
    expect(screen.queryByText(biblia.cargandoLibros)).toBeNull();
  });

  it('dice que puede haber más traducciones, y al volver la red aparecen', async () => {
    await yaDescargada();
    fuera.hayRed = false;
    montar();
    await irALaLista();
    expect(await screen.findByText(descarga.soloLasDescargadas)).toBeTruthy();

    Object.assign(fuera, { hayRed: true, traducciones: [traduccion('t1'), traduccion('t2')] });
    await pulsar(comun.reintentar);
    expect(await screen.findByRole('radio', { name: 'Traducción t2' })).toBeTruthy();
    expect(screen.queryByText(descarga.soloLasDescargadas)).toBeNull();
  });

  it('lo subrayado también enseña su texto', async () => {
    await yaDescargada();
    fuera.hayRed = false;
    montar();
    await abrirRut();
    await pulsar('Capítulo 1');
    const versiculo = await screen.findByText(/Ejemplo t1 RUT 1/);
    await act(async () => void fireEvent.press(versiculo));
    await pulsar(biblia.marcas.estilos.verde);
    await pulsar(comun.volver);
    await pulsar(comun.volver);
    await pulsar(comun.volver);
    await act(async () =>
      fireEvent.press(
        await screen.findByRole('button', { name: new RegExp(biblia.guardado.titulo) }),
      ),
    );

    expect(await screen.findByText(/Ejemplo t1 RUT 1/)).toBeTruthy();
    expect(screen.queryByText(biblia.guardado.sinTexto)).toBeNull();
  });

  it('con conexión tampoco se pide lo que ya está', async () => {
    await yaDescargada();
    montar();
    await abrirRut();
    await pulsar('Capítulo 2');
    await screen.findByText(/Ejemplo t1 RUT 2/);

    expect(pedidos('bible_verses')).toBe(0);
    expect(pedidos('bible_books')).toBe(0);
  });
});

describe('quitarla', () => {
  it('pregunta antes, y se puede dejar', async () => {
    await yaDescargada();
    montar();
    await irALaLista();
    await pulsar(QUITAR);
    expect(screen.getByText(descarga.preguntaQuitar)).toBeTruthy();
    await pulsar(descarga.dejarla);
    expect(screen.queryByText(descarga.preguntaQuitar)).toBeNull();
    expect(await textosGuardados()).toBe(4);

    await pulsar(QUITAR);
    await pulsar(descarga.quitarSi);
    expect(await screen.findByRole('button', { name: DESCARGAR })).toBeTruthy();
    expect(await textosGuardados()).toBe(0);
  });

  it('si se vuelve a pedir enseguida, se vuelve a bajar', async () => {
    // Como en la aplicación, que da por bueno durante un minuto lo que acaba de traer.
    const cliente = new QueryClient({
      defaultOptions: { queries: { staleTime: 60_000 }, mutations: { gcTime: 0 } },
    });
    montar(
      <QueryClientProvider client={cliente}>
        <BibliaContenedor />
      </QueryClientProvider>,
    );
    await descargar();
    await pulsar(QUITAR);
    await pulsar(descarga.quitarSi);
    await pulsar(DESCARGAR);

    expect(await entera()).toBeTruthy();
    expect(await textosGuardados()).toBe(4);
    screen.unmount();
    cliente.clear();
  });
});

describe('si dejan de permitirla', () => {
  it('se quita de aquí, lo dice con su nombre, y el aviso se cierra', async () => {
    await yaDescargada();
    fuera.traducciones = [traduccion('t1', { offline_available: false })];
    jest.replaceProperty(configuracion.descargas, 'vigenciaMs', 1);
    await new Promise((listo) => setTimeout(listo, 5));
    montar();

    const aviso = descarga.retirada.replace('{{nombre}}', UNA);
    expect(await screen.findByText(aviso)).toBeTruthy();
    expect(await textosGuardados()).toBe(0);

    await pulsar(descarga.entendido);
    await esperarQueSeVaya(() => screen.queryByText(aviso));
    expect(await sincronizacion.almacen.listarDescargas('bible_translations')).toEqual([]);
    // Con conexión se sigue leyendo.
    expect(await screen.findByRole('button', { name: biblia.antiguoTestamento })).toBeTruthy();
    await irALaLista();
    expect(await screen.findByText(traducciones.necesitaConexion)).toBeTruthy();
  });
});

describe('lo que se pulsa y no sale', () => {
  it('no se ha podido anotar: se dice, y al irse a otra cosa no se arrastra', async () => {
    montar();
    await irALaLista();
    await screen.findByRole('button', { name: DESCARGAR });
    jest
      .spyOn(sincronizacion.almacen, 'guardarDescargas')
      .mockRejectedValueOnce(new Error('SQLITE_FULL'));
    await pulsar(DESCARGAR);
    expect(await screen.findByText(errores.cambio)).toBeTruthy();
    expect(boton(DESCARGAR)).toBeTruthy();

    await pulsar(comun.volver);
    await irALaLista();
    await screen.findByRole('button', { name: DESCARGAR });
    expect(screen.queryByText(errores.cambio)).toBeNull();
  });

  it('no se ha podido quitar: sigue aquí, y se puede repetir', async () => {
    await yaDescargada();
    montar();
    await irALaLista();
    jest
      .spyOn(sincronizacion.almacen, 'quitarDescargas')
      .mockRejectedValueOnce(new Error('SQLITE_IOERR'));
    await pulsar(QUITAR);
    await pulsar(descarga.quitarSi);
    expect(await screen.findByText(errores.cambio)).toBeTruthy();
    expect(await textosGuardados()).toBe(4);

    await pulsar(QUITAR);
    await pulsar(descarga.quitarSi);
    expect(await screen.findByRole('button', { name: DESCARGAR })).toBeTruthy();
    expect(screen.queryByText(errores.cambio)).toBeNull();
  });
});
