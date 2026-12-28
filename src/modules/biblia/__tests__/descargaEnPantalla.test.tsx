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
import { esperarQueSeVaya } from '@shared/testing/desaparicion';
import { llaveDePrueba } from '@shared/testing/llave';
import { renderizar } from '@shared/testing/renderizar';

import { BibliaContenedor } from '../screens/BibliaContenedor';
import { BibliaAlDia } from '../services/BibliaAlDia';

const USUARIO = 'usuario-1';
const { biblia, comun, errores } = es;
const { descarga } = biblia;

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
  await olvidarDispositivo();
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
const boton = (nombre: string) => screen.queryByRole('button', { name: nombre });
const unRato = (ms = 60) => act(async () => new Promise((listo) => setTimeout(listo, ms)));
const textosGuardados = async (id = 't1') =>
  (await sincronizacion.almacen.listarDescargas(`bible_verses:${id}`)).length;
const progreso = () => screen.getByRole('progressbar').props.accessibilityValue.now;

async function descargar(nombre = 'Traducción t1'): Promise<void> {
  await pulsar(nombre);
  await pulsar(descarga.descargar);
}
async function yaDescargada(): Promise<void> {
  const { unmount } = montar();
  await descargar();
  await screen.findByRole('button', { name: descarga.entera });
  unmount();
  mockPeticion.mockClear();
}

describe('ofrecerla', () => {
  it('se ofrece encima de los libros, y con un toque queda en el teléfono', async () => {
    montar();
    await descargar();

    expect(await screen.findByRole('button', { name: descarga.entera })).toBeTruthy();
    expect(await textosGuardados()).toBe(4);
    expect(boton(descarga.descargar)).toBeNull();
  });

  it('si su licencia no lo permite, no se menciona', async () => {
    fuera.traducciones = [traduccion('t1', { offline_available: false })];
    montar();
    await pulsar('Traducción t1');

    expect(await screen.findByRole('button', { name: 'Libro RUT' })).toBeTruthy();
    expect(screen.queryByText(descarga.descargar)).toBeNull();
  });

  it('no se baja nada sin pedirlo', async () => {
    montar(
      <>
        <BibliaAlDia />
        <BibliaContenedor />
      </>,
    );
    await pulsar('Traducción t1');
    await screen.findByRole('button', { name: descarga.descargar });
    await unRato();

    expect(pedidos('bible_verses')).toBe(0);
  });
});

describe('mientras llega', () => {
  it('dice cuánto lleva, y se puede leer', async () => {
    const soltar = retener('OBA');
    montar();
    await descargar();

    expect(await screen.findByText('1 de 3 libros')).toBeTruthy();
    expect(screen.getByText(descarga.enMarcha)).toBeTruthy();
    // La mitad de los capítulos, aunque sea un tercio de los libros.
    expect(progreso()).toBe(50);

    await pulsar('Libro RUT');
    await pulsar('Capítulo 2');
    expect(await screen.findByText(/Ejemplo t1 RUT 2/)).toBeTruthy();
    // Ese libro ya está aquí: no se vuelve a pedir.
    expect(pedidos('chapter_number=eq.2')).toBe(0);

    await act(async () => soltar());
    await pulsar(biblia.volverALibros);
    expect(await screen.findByRole('button', { name: descarga.entera })).toBeTruthy();
  });

  it('sigue aunque se salga de la Biblia', async () => {
    const soltar = retener('OBA');
    const { unmount } = montar();
    await descargar();
    await screen.findByText('1 de 3 libros');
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
    await screen.findByRole('button', { name: descarga.entera });

    expect(pedidos('bible_verses')).toBe(3);
  });

  it('se puede cancelar, y preguntan antes', async () => {
    const soltar = retener('OBA');
    montar();
    await descargar();
    await screen.findByText('1 de 3 libros');

    await pulsar(descarga.cancelar);
    expect(screen.getByText(descarga.preguntaCancelar)).toBeTruthy();
    await pulsar(descarga.cancelarNo);
    expect(screen.getByText(descarga.enMarcha)).toBeTruthy();

    await pulsar(descarga.cancelar);
    await pulsar(descarga.cancelarSi);
    expect(await screen.findByRole('button', { name: descarga.descargar })).toBeTruthy();
    // Lo que estaba llegando ya no se guarda.
    await act(async () => soltar());
    await unRato();
    expect(await textosGuardados()).toBe(0);
    expect(await sincronizacion.almacen.listarDescargas('bible_translations')).toEqual([]);

    // Y si se cambia de idea, se puede volver a pedir.
    await pulsar(descarga.descargar);
    expect(await screen.findByRole('button', { name: descarga.entera })).toBeTruthy();
  });

  it('un libro que llega justo al cancelar no la trae de vuelta', async () => {
    const soltar = retener('OBA');
    montar();
    await descargar();
    await screen.findByText('1 de 3 libros');
    const { almacen } = sincronizacion;
    const deVerdad = almacen.quitarDescargas.bind(almacen);
    jest.spyOn(almacen, 'quitarDescargas').mockImplementationOnce(async (cuales) => {
      await deVerdad(cuales);
      soltar();
      await new Promise((listo) => setTimeout(listo, 40));
    });
    await pulsar(descarga.cancelar);
    await pulsar(descarga.cancelarSi);

    expect(await screen.findByRole('button', { name: descarga.descargar })).toBeTruthy();
    expect(await textosGuardados()).toBe(0);
    expect(await almacen.listarDescargas('bible_translations')).toEqual([]);
  });

  it('si acaba con la pregunta abierta, no la confunde con la de quitarla', async () => {
    const soltar = retener('OBA');
    montar();
    await descargar();
    await screen.findByText('1 de 3 libros');
    await pulsar(descarga.cancelar);
    await act(async () => soltar());

    expect(await screen.findByRole('button', { name: descarga.entera })).toBeTruthy();
    expect(screen.queryByText(descarga.preguntaQuitar)).toBeNull();
  });

  it('se pueden pedir dos', async () => {
    fuera.traducciones = [traduccion('t1'), traduccion('t2')];
    const soltar = retener('OBA');
    montar();
    await descargar('Traducción t1');
    await screen.findByText('1 de 3 libros');
    await pulsar(comun.volver);
    await descargar('Traducción t2');
    await screen.findByText('0 de 3 libros');
    await act(async () => soltar());

    expect(await screen.findByRole('button', { name: descarga.entera })).toBeTruthy();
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
    await screen.findByText('1 de 3 libros');
    fuera.hayRed = false;
    await act(async () => soltar());

    expect(await screen.findByText(descarga.enPausa)).toBeTruthy();
    expect(screen.getByText('1 de 3 libros')).toBeTruthy();
    expect(screen.queryByText(descarga.sinSitio)).toBeNull();

    mockPeticion.mockClear();
    fuera.hayRed = true;
    expect(await screen.findByRole('button', { name: descarga.entera })).toBeTruthy();
    expect(pedidos('book_code=eq.RUT')).toBe(0);
  });

  it('se puede pedir que siga ya', async () => {
    montar();
    await pulsar('Traducción t1');
    await screen.findByRole('button', { name: descarga.descargar });
    fuera.hayRed = false;
    // Pedirla sin red también vale.
    await pulsar(descarga.descargar);
    expect(await screen.findByText(descarga.enPausa)).toBeTruthy();
    expect(screen.getByText('0 de 3 libros')).toBeTruthy();

    fuera.hayRed = true;
    await pulsar(descarga.seguir);
    expect(await screen.findByRole('button', { name: descarga.entera })).toBeTruthy();
  });

  it('un tropiezo de un momento ni se nota', async () => {
    mockPeticion.mockImplementation(contestar);
    montar();
    await pulsar('Traducción t1');
    await screen.findByRole('button', { name: descarga.descargar });
    mockPeticion.mockRejectedValueOnce(sinRed());
    await pulsar(descarga.descargar);

    expect(await screen.findByRole('button', { name: descarga.entera })).toBeTruthy();
    expect(screen.queryByText(descarga.enPausa)).toBeNull();
  });

  it('al abrir la aplicación otra vez sigue sin que nadie lo pida', async () => {
    const soltar = retener('OBA');
    const { unmount } = montar();
    await descargar();
    await screen.findByText('1 de 3 libros');
    unmount();
    soltar();

    montar();
    await pulsar('Traducción t1');
    expect(await screen.findByRole('button', { name: descarga.entera })).toBeTruthy();
    expect(pedidos('book_code=eq.RUT')).toBe(1);
  });

  it('sin sitio en el teléfono lo dice, y no insiste sola', async () => {
    jest.replaceProperty(configuracion.descargas, 'insistirMs', 20);
    montar();
    await pulsar('Traducción t1');
    await screen.findByRole('button', { name: descarga.descargar });
    const { almacen } = sincronizacion;
    const deVerdad = almacen.guardarDescargas.bind(almacen);
    const lleno = jest.spyOn(almacen, 'guardarDescargas').mockImplementation(async (varias) => {
      if (varias.length > 1) throw new Error('SQLITE_FULL: database or disk is full');
      return deVerdad(varias);
    });
    await pulsar(descarga.descargar);

    expect(await screen.findByText(descarga.fallida)).toBeTruthy();
    expect(screen.getByText(descarga.sinSitio)).toBeTruthy();
    // Volvería a bajar lo mismo, una y otra vez, para nada.
    const pedidas = mockPeticion.mock.calls.length;
    await unRato(100);
    expect(mockPeticion).toHaveBeenCalledTimes(pedidas);

    lleno.mockRestore();
    await pulsar(descarga.seguir);
    expect(await screen.findByRole('button', { name: descarga.entera })).toBeTruthy();
  });

  it('abierta sin conexión no hay sesión todavía: espera, y no manda a entrar otra vez', async () => {
    montar();
    await pulsar('Traducción t1');
    await screen.findByRole('button', { name: descarga.descargar });
    mockPeticion.mockRejectedValue(
      new ErrorApp({
        codigo: 'SIN_SESION',
        categoria: 'autenticacion',
        claveMensaje: 'errores.autenticacion',
        puedeReintentarse: false,
      }),
    );
    await pulsar(descarga.descargar);

    expect(await screen.findByText(descarga.enPausa)).toBeTruthy();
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

    expect(await screen.findByText(descarga.esperaWifi)).toBeTruthy();
    await unRato();
    expect(pedidos('bible_verses')).toBe(0);
    expect(boton(descarga.seguir)).toBeNull();
  });

  it('con «usar solo wifi» y wifi, se baja', async () => {
    await ajustes({ wifi_only_downloads: true });
    montar();
    await descargar();

    expect(await screen.findByRole('button', { name: descarga.entera })).toBeTruthy();
  });

  it('con la copia en la nube apagada también: no es contenido suyo', async () => {
    await ajustes({ cloud_backup_enabled: false });
    montar();
    await descargar();

    expect(await screen.findByRole('button', { name: descarga.entera })).toBeTruthy();
  });

  it('mientras no se sepa qué red quiere usar, no empieza', async () => {
    await olvidarDispositivo();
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
    await screen.findByText('0 de 3 libros');
    await unRato();

    expect(pedidos('bible_verses')).toBe(0);
  });

  it('al bloquearse para, y al desbloquear sigue', async () => {
    const soltar = retener('OBA');
    montar();
    await descargar();
    await screen.findByText('1 de 3 libros');
    act(() => useEstadoSesion.getState().bloquear());
    await act(async () => soltar());
    await unRato();
    expect(await textosGuardados()).toBe(2);

    act(() =>
      useEstadoSesion.getState().abrirSesion({ id: USUARIO, correo: 'a@ejemplo.invalid' }, 'd-1'),
    );
    expect(await screen.findByRole('button', { name: descarga.entera })).toBeTruthy();
  });
});

describe('sin conexión', () => {
  it('se elige, se busca el libro y se lee', async () => {
    await yaDescargada();
    fuera.hayRed = false;
    montar();

    await pulsar('Traducción t1');
    await pulsar('Libro RUT');
    await pulsar('Capítulo 2');
    expect(await screen.findByText(/Ejemplo t1 RUT 2/)).toBeTruthy();
    // Y se pasa al siguiente.
    await pulsar('Libro OBA 1');
    expect(await screen.findByText(/Ejemplo t1 OBA 1/)).toBeTruthy();
  });

  it('no espera a que la red diga que no', async () => {
    await yaDescargada();
    mockPeticion.mockImplementation(() => new Promise(() => undefined));
    montar();

    await pulsar('Traducción t1');
    expect(await screen.findByRole('button', { name: 'Libro RUT' })).toBeTruthy();
    expect(screen.queryByText(biblia.cargandoLibros)).toBeNull();
  });

  it('dice que puede haber más traducciones, y al volver la red aparecen', async () => {
    await yaDescargada();
    fuera.hayRed = false;
    montar();
    expect(await screen.findByText(descarga.soloLasDescargadas)).toBeTruthy();
    expect(screen.queryByText(biblia.librosSinConexion)).toBeNull();

    Object.assign(fuera, { hayRed: true, traducciones: [traduccion('t1'), traduccion('t2')] });
    await pulsar(comun.reintentar);
    expect(await screen.findByRole('button', { name: 'Traducción t2' })).toBeTruthy();
    expect(screen.queryByText(descarga.soloLasDescargadas)).toBeNull();
  });

  it('lo subrayado también enseña su texto', async () => {
    await yaDescargada();
    fuera.hayRed = false;
    montar();
    await pulsar('Traducción t1');
    await pulsar('Libro RUT');
    await pulsar('Capítulo 1');
    const versiculo = await screen.findByText(/Ejemplo t1 RUT 1/);
    await act(async () => void fireEvent.press(versiculo));
    await pulsar(biblia.marcas.estilos.verde);
    await pulsar(biblia.volverALibros);
    await pulsar(biblia.marcas.subrayados);

    expect(await screen.findByText(/Ejemplo t1 RUT 1/)).toBeTruthy();
    expect(screen.queryByText(biblia.marcas.sinTexto)).toBeNull();
  });

  it('con conexión tampoco se pide lo que ya está', async () => {
    await yaDescargada();
    montar();
    await pulsar('Traducción t1');
    await pulsar('Libro RUT');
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
    await pulsar('Traducción t1');
    await pulsar(descarga.entera);
    expect(screen.getByText(descarga.preguntaQuitar)).toBeTruthy();
    await pulsar(descarga.dejarla);
    expect(screen.queryByText(descarga.preguntaQuitar)).toBeNull();
    expect(await textosGuardados()).toBe(4);

    await pulsar(descarga.entera);
    await pulsar(descarga.quitar);
    expect(await screen.findByRole('button', { name: descarga.descargar })).toBeTruthy();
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
    await pulsar(descarga.entera);
    await pulsar(descarga.quitar);
    await pulsar(descarga.descargar);

    expect(await screen.findByRole('button', { name: descarga.entera })).toBeTruthy();
    expect(await textosGuardados()).toBe(4);
    screen.unmount();
    cliente.clear();
  });

  it('en la lista de traducciones se ve cuál está en el teléfono', async () => {
    fuera.traducciones = [traduccion('t1'), traduccion('t2')];
    await yaDescargada();
    montar();
    await screen.findByRole('button', { name: 'Traducción t2' });

    expect(screen.getAllByText(descarga.entera)).toHaveLength(1);
  });
});

describe('si dejan de permitirla', () => {
  it('se quita de aquí, lo dice con su nombre, y el aviso se cierra', async () => {
    await yaDescargada();
    fuera.traducciones = [traduccion('t1', { offline_available: false })];
    jest.replaceProperty(configuracion.descargas, 'vigenciaMs', 1);
    await new Promise((listo) => setTimeout(listo, 5));
    montar();

    const aviso = descarga.retirada.replace('{{nombre}}', 'Traducción t1');
    expect(await screen.findByText(aviso)).toBeTruthy();
    expect(await textosGuardados()).toBe(0);

    await pulsar(descarga.entendido);
    await esperarQueSeVaya(() => screen.queryByText(aviso));
    expect(await sincronizacion.almacen.listarDescargas('bible_translations')).toEqual([]);
    // Con conexión se sigue leyendo.
    await pulsar('Traducción t1');
    expect(await screen.findByRole('button', { name: 'Libro RUT' })).toBeTruthy();
    expect(screen.queryByText(descarga.descargar)).toBeNull();
  });
});

describe('lo que se pulsa y no sale', () => {
  it('no se ha podido anotar: se dice, y al irse a otra cosa no se arrastra', async () => {
    fuera.traducciones = [traduccion('t1'), traduccion('t2')];
    montar();
    await pulsar('Traducción t1');
    await screen.findByRole('button', { name: descarga.descargar });
    jest
      .spyOn(sincronizacion.almacen, 'guardarDescargas')
      .mockRejectedValueOnce(new Error('SQLITE_FULL'));
    await pulsar(descarga.descargar);
    expect(await screen.findByText(errores.cambio)).toBeTruthy();
    expect(boton(descarga.descargar)).toBeTruthy();

    await pulsar(comun.volver);
    await pulsar('Traducción t2');
    await screen.findByRole('button', { name: descarga.descargar });
    expect(screen.queryByText(errores.cambio)).toBeNull();
  });

  it('no se ha podido quitar: sigue aquí, y se puede repetir', async () => {
    await yaDescargada();
    montar();
    await pulsar('Traducción t1');
    jest
      .spyOn(sincronizacion.almacen, 'quitarDescargas')
      .mockRejectedValueOnce(new Error('SQLITE_IOERR'));
    await pulsar(descarga.entera);
    await pulsar(descarga.quitar);
    expect(await screen.findByText(errores.cambio)).toBeTruthy();
    expect(await textosGuardados()).toBe(4);

    await pulsar(descarga.entera);
    await pulsar(descarga.quitar);
    expect(await screen.findByRole('button', { name: descarga.descargar })).toBeTruthy();
    expect(screen.queryByText(errores.cambio)).toBeNull();
  });
});
