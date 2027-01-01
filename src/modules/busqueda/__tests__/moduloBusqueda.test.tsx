// La búsqueda en pantalla: qué sale, qué no, y qué se envía. El cifrado, el almacén y los
// repositorios son los de verdad; solo la red es un doble.
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native';

import type { Traduccion, Versiculo } from '@modules/biblia/models/biblia';
import {
  crearRepositorioBibliaGuardada,
  tipoDeTexto,
} from '@modules/biblia/repositories/repositorioBibliaGuardada';
import { crearRepositorioNotasBiblicas } from '@modules/biblia/repositories/repositorioNotasBiblicas';
import { crearRepositorioDiario } from '@modules/diario/repositories/repositorioDiario';
import { crearRepositorioOracion } from '@modules/oracion/repositories/repositorioOracion';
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
  inicializarCuenta,
  olvidarDispositivo,
} from '@shared/services/keys/servicioClaves';
import { crearServidorEnMemoria } from '@shared/services/sync/__tests__/servidorEnMemoria';
import { useEstadoSesion } from '@shared/state/estadoSesion';
import { esperarQueSeVaya } from '@shared/testing/desaparicion';
import { llaveDePrueba } from '@shared/testing/llave';
import { renderizar, usarIdioma } from '@shared/testing/renderizar';

import { BusquedaContenedor } from '../screens/BusquedaContenedor';

const { busqueda } = es;
const USUARIO = 'usuario-1';
const claveHash = () => clavesDerivadas().claveHash;

type Respuesta = { estado: number; filas: readonly unknown[]; codigo: null };
const mockPeticion = jest.fn();
jest.mock('@shared/services/supabase/rest', () => ({
  crearClienteRest: () => ({
    peticion: (parametros: unknown) => mockPeticion(parametros),
    comoError: () => new Error('fallo del servidor'),
  }),
}));

const TRADUCCION = {
  id: 't1',
  code: 'prueba',
  name: 'Traducción de prueba',
  language_code: 'es',
  offline_available: true,
};
const LIBRO = {
  book_code: 'JHN',
  book_name: 'Juan',
  testament: 'nuevo',
  book_order: 43,
  chapter_count: 21,
};
let tablas: Record<string, readonly unknown[]>;
let alBuscarFuera: (cuerpo: Record<string, unknown>) => Promise<Respuesta>;
const hallado = (numero: number, texto = 'Un río de ejemplo') => ({
  book_code: 'JHN',
  chapter_number: 7,
  verse_number: numero,
  verse_text: texto,
});

let sincronizacion: Sincronizacion;
const alAbrir = jest.fn();
let consultas: QueryClient;
function LasConsultas() {
  consultas = useQueryClient();
  return null;
}

beforeEach(async () => {
  jest.clearAllMocks();
  bloquear();
  await olvidarDispositivo(USUARIO);
  await inicializarCuenta({ usuarioId: USUARIO, llave: llaveDePrueba() });
  useEstadoSesion
    .getState()
    .abrirSesion({ id: USUARIO, correo: 'ana@ejemplo.invalid' }, 'dispositivo-1');
  sincronizacion = crearSincronizacionDePrueba({
    usuarioId: USUARIO,
    remoto: crearServidorEnMemoria(),
  });
  tablas = { bible_translations: [TRADUCCION], bible_books: [LIBRO] };
  alBuscarFuera = async () => ({ estado: 200, filas: [hallado(38)], codigo: null });
  mockPeticion.mockImplementation(
    async ({ ruta, cuerpo }: { ruta: string; cuerpo: Record<string, unknown> }) =>
      ruta === '/rpc/buscar_versiculos'
        ? alBuscarFuera(cuerpo)
        : { estado: 200, filas: tablas[/^\/(\w+)/.exec(ruta)?.[1] ?? ''] ?? [], codigo: null },
  );
});

afterEach(() => jest.restoreAllMocks());
afterAll(() => useEstadoSesion.getState().cerrarSesion());

const diario = () =>
  crearRepositorioDiario({
    ...sincronizacion,
    claveDiario: () => claveDeDominio('diario'),
    claveHash,
  });
const oracion = () =>
  crearRepositorioOracion({
    ...sincronizacion,
    claveOracion: () => claveDeDominio('oracion'),
    claveHash,
  });
const escribirEntrada = (titulo: string, cuerpo: string, fecha = '2026-07-20', enArca = false) =>
  diario().guardar({
    titulo,
    cuerpo,
    etiquetas: [],
    tipo: 'general',
    fecha,
    protegidaConArca: enArca,
  });

const montar = (donde?: 'notas') =>
  renderizar(
    <ProveedorSincronizacion
      usuarioId={USUARIO}
      dispositivoId="dispositivo-1"
      construir={async () => sincronizacion}
      sincronizarEnSegundoPlano={false}
    >
      <LasConsultas />
      <BusquedaContenedor alAbrir={alAbrir} {...(donde === undefined ? {} : { donde })} />
    </ProveedorSincronizacion>,
  );
const escribir = async (texto: string): Promise<void> => {
  const campo = await screen.findByLabelText(busqueda.campo);
  await act(async () => void fireEvent.changeText(campo, texto));
};
const boton = (nombre: string | RegExp) => screen.findByRole('button', { name: nombre });
const pulsar = async (nombre: string | RegExp): Promise<void> => {
  const uno = await boton(nombre);
  await act(async () => void fireEvent.press(uno));
};
const enviadas = (): unknown[] =>
  mockPeticion.mock.calls
    .filter(([{ ruta }]) => ruta === '/rpc/buscar_versiculos')
    .map(([{ cuerpo }]) => cuerpo.p_palabras);
/** Dice qué se va a buscar: «Buscar «rio» en la Biblia». */
const BUSCAR_EN_LA_BIBLIA = /^Buscar «.*» en la Biblia$/;
const buscarEnLaBiblia = () => pulsar(BUSCAR_EN_LA_BIBLIA);
const UNO_SOLO = busqueda.encontrado_one.replace('{{count}}', '1');
/** Lo que ha salido con ese nombre, en orden. */
const salidos = (nombre: RegExp): string[] =>
  screen.queryAllByRole('button', { name: nombre }).map(({ props }) => props.accessibilityLabel);

describe('lo propio', () => {
  it('antes de escribir explica qué se busca y dónde', async () => {
    montar();
    expect(await screen.findByText(busqueda.queSeBusca)).toBeTruthy();
    expect(screen.getByText(busqueda.privacidad)).toBeTruthy();
    // Con una letra saldría casi todo.
    await escribir('a');
    expect(screen.getByText(busqueda.queSeBusca)).toBeTruthy();
  });

  it('se encuentra sin tildes, y se abre lo que es', async () => {
    const entrada = await escribirEntrada('Junto al agua', 'Hoy vi el río en calma.');
    await oracion().guardar({ titulo: 'Por el viaje', detalle: '', personas: [], categoria: null });
    montar();
    await escribir('RIO');

    expect(await screen.findByText(UNO_SOLO)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Por el viaje' })).toBeNull();
    const fila = await boton('Junto al agua');
    expect(within(fila).getByText('río')).toBeTruthy();
    expect(within(fila).getByText('Diario · 20 de julio de 2026')).toBeTruthy();
    // Quien no lo ve lo oye: por qué ha salido y de cuándo es.
    expect(fila.props.accessibilityHint).toBe(
      'Hoy vi el río en calma. Diario · 20 de julio de 2026',
    );

    fireEvent.press(fila);
    expect(alAbrir).toHaveBeenCalledWith({
      a: 'registro',
      tipo: 'journal_entries',
      clave: entrada.id,
    });
  });

  it('lo del Arca no sale, ni se dice que falta algo', async () => {
    await escribirEntrada('El río', 'De siempre');
    await escribirEntrada('Lo del río', 'Solo mío', '2026-07-21', true);
    montar();
    await escribir('rio');
    expect(await screen.findByText(UNO_SOLO)).toBeTruthy();
    expect(salidos(/río/)).toEqual(['El río']);
    expect(screen.queryByText(/no se puede abrir/)).toBeNull();
  });

  it('por un tema de la Biblioteca de Vida, y se ve cuál', async () => {
    await escribirEntrada('Mañana', 'Me angustia el examen');
    montar();
    await escribir('ansiedad');
    expect(within(await boton('Mañana')).getByText(es.biblioteca.temas.ansiedad)).toBeTruthy();
  });

  it('empieza por tres, y se puede seguir mirando en su sitio', async () => {
    for (const dia of [1, 2, 3, 4, 5]) {
      await escribirEntrada(`Paseo ${dia}`, 'El río', `2026-07-0${dia}`);
    }
    await oracion().guardar({ titulo: 'Por el paseo', detalle: '', personas: [], categoria: null });
    montar();
    await escribir('paseo');
    expect(await screen.findByText('6 resultados en lo tuyo')).toBeTruthy();
    expect(salidos(/^Paseo \d$/)).toEqual(['Paseo 5', 'Paseo 4', 'Paseo 3']);

    await pulsar('Más en Diario');
    expect(salidos(/^Paseo \d$/)).toHaveLength(5);
    expect(salidos(/^Por el paseo$/)).toEqual([]);
    expect((await boton('Buscar solo en Diario')).props.accessibilityState).toMatchObject({
      selected: true,
    });
    await pulsar('Buscar en todo');
    expect(salidos(/^Paseo \d$/)).toHaveLength(3);
  });

  it('en un sitio con mucho se va viendo por partes, hasta que se busca otra cosa', async () => {
    for (let vez = 1; vez <= 25; vez += 1) await escribirEntrada(`Paseo ${vez}`, 'El río');
    montar();
    await pulsar('Buscar solo en Diario');
    await escribir('paseo');
    await waitFor(() => expect(salidos(/^Paseo \d+$/)).toHaveLength(20));
    await pulsar(busqueda.verMas);
    expect(salidos(/^Paseo \d+$/)).toHaveLength(25);
    expect(screen.queryByRole('button', { name: busqueda.verMas })).toBeNull();

    await escribir('rio');
    await waitFor(() => expect(salidos(/^Paseo \d+$/)).toHaveLength(20));
  });

  it('si no está en ese sitio pero sí en otro, lo dice', async () => {
    await escribirEntrada('El río', 'De siempre');
    montar();
    await pulsar('Buscar solo en Oración');
    await escribir('rio');
    expect(await screen.findByText(busqueda.nadaAqui)).toBeTruthy();
    // La Biblia no es de ese sitio.
    expect(screen.queryByRole('button', { name: BUSCAR_EN_LA_BIBLIA })).toBeNull();
    await escribir('zanahoria');
    expect(await screen.findByText(busqueda.nada)).toBeTruthy();
    await pulsar('Buscar solo en Biblia');
    expect(await boton(BUSCAR_EN_LA_BIBLIA)).toBeTruthy();
  });

  it('sin nada que enseñar lo dice con calma, y se puede borrar lo escrito', async () => {
    montar();
    await escribir('zanahoria');
    expect(await screen.findByText(busqueda.nada)).toBeTruthy();
    await pulsar(busqueda.borrar);
    expect(screen.getByLabelText(busqueda.campo).props.value).toBe('');
    expect(screen.getByText(busqueda.queSeBusca)).toBeTruthy();
    expect(screen.queryByRole('button', { name: busqueda.borrar })).toBeNull();
  });

  it('una parte de la aplicación se encuentra por su nombre, y se va a ella', async () => {
    montar();
    await escribir('habitos');
    expect(await screen.findByRole('header', { name: busqueda.sitios })).toBeTruthy();
    // Ya tiene a dónde ir: que no haya nada suyo no le dice nada.
    expect(screen.queryByText(busqueda.nada)).toBeNull();
    // «Hábitos» también es un filtro: se distingue por lo que dice de sí.
    fireEvent.press(screen.getByA11yHint(es.explorar.paraQue.habitos));
    expect(alAbrir).toHaveBeenCalledWith({ a: 'modulo', modulo: 'habitos' });

    // Mirando solo en el diario se busca lo escrito en él.
    await pulsar(busqueda.soloEn.replace('{{donde}}', busqueda.filtros.diario));
    expect(screen.queryByRole('header', { name: busqueda.sitios })).toBeNull();
    expect(await screen.findByText(busqueda.nada)).toBeTruthy();
  });

  it('si algo no se puede abrir se dice, y lo demás sale', async () => {
    await escribirEntrada('El río', 'De siempre');
    const { id } = await escribirEntrada('Otro río', 'Más lejos');
    const { listar } = sincronizacion.almacen;
    jest
      .spyOn(sincronizacion.almacen, 'listar')
      .mockImplementation(async (...de) =>
        (await listar(...de)).map((uno) =>
          uno.id === id ? { ...uno, sobre: { ...uno.sobre, encryptedPayload: 'AAAA' } } : uno,
        ),
      );
    montar();
    await escribir('rio');
    expect(await screen.findByText(UNO_SOLO)).toBeTruthy();
    expect(screen.getByText(/^Hay 1 cosa que no se puede abrir/)).toBeTruthy();
  });

  it('si no se puede leer el teléfono no dice que no hay nada, y se puede reintentar', async () => {
    await escribirEntrada('El río', 'De siempre');
    const espia = jest
      .spyOn(sincronizacion.almacen, 'listar')
      .mockRejectedValue(new Error('SQLITE_CORRUPT'));
    montar();
    await escribir('rio');
    const reintentar = await boton('Reintentar');
    expect(screen.queryByText(busqueda.nada)).toBeNull();
    expect(JSON.stringify(screen.toJSON())).not.toContain('SQLITE');

    espia.mockRestore();
    await act(async () => void fireEvent.press(reintentar));
    expect(await screen.findByText(UNO_SOLO)).toBeTruthy();
  });
});

describe('la Biblia', () => {
  it('un pasaje escrito se ofrece sin preguntar a nadie', async () => {
    montar();
    await escribir('jn 3:16');
    await pulsar('Juan 3:16');
    expect(alAbrir).toHaveBeenCalledWith({
      a: 'pasaje',
      traduccionId: 't1',
      libro: 'JHN',
      capitulo: 3,
      versiculo: 16,
    });
    expect(enviadas()).toEqual([]);
  });

  it('con el pasaje a la vista no dice que no hay nada', async () => {
    montar();
    await escribir('jn 3:16');
    await boton('Juan 3:16');
    // Lo suyo ya se ha mirado: si fuera a decirlo, estaría dicho.
    await boton(BUSCAR_EN_LA_BIBLIA);
    expect(screen.queryByText(busqueda.nada)).toBeNull();
  });

  it('con el nombre de un libro se ofrece el libro, para elegir el capítulo', async () => {
    montar();
    await escribir('juan');
    expect(await screen.findByText(busqueda.libros)).toBeTruthy();
    // Uno de los planes también lo nombra, y el libro va delante.
    const [libro] = await screen.findAllByRole('button', { name: 'Juan' });
    await act(async () => void fireEvent.press(libro!));
    expect(alAbrir).toHaveBeenCalledWith({ a: 'libro', traduccionId: 't1', libro: 'JHN' });
  });

  it('si el libro solo tiene un capítulo, se abre', async () => {
    tablas = {
      ...tablas,
      bible_books: [{ ...LIBRO, book_code: 'JUD', book_name: 'Judas', chapter_count: 1 }],
    };
    montar();
    await escribir('judas');
    await pulsar('Judas');
    expect(alAbrir).toHaveBeenCalledWith({
      a: 'pasaje',
      traduccionId: 't1',
      libro: 'JUD',
      capitulo: 1,
      versiculo: null,
    });
  });

  it('viniendo de la Biblia se empieza buscando en ella, y se dice qué se puede escribir', async () => {
    await escribirEntrada('Un río', 'Agua.');
    montar('notas');
    expect(await screen.findByText(busqueda.queSeBuscaEnLaBiblia)).toBeTruthy();
    expect(screen.queryByText(busqueda.queSeBusca)).toBeNull();

    // Lo de fuera no se esconde: se dice que lo hay, y se puede ir a verlo.
    await escribir('rio');
    expect(await screen.findByText(busqueda.nadaAqui)).toBeTruthy();
  });

  it('si la traducción es de API.Bible, se dice que lo escrito llega hasta allí', async () => {
    tablas = {
      ...tablas,
      bible_translations: [
        { ...TRADUCCION, code: '1111111111111111-01', offline_available: false },
      ],
    };
    montar();
    await escribir('rio');
    expect(await screen.findByText(busqueda.biblia.seEnviaFuera)).toBeTruthy();
    expect(screen.queryByText(busqueda.biblia.seEnvia)).toBeNull();
    expect(enviadas()).toEqual([]);
  });

  it('nada sale del teléfono hasta que se pide, y se avisa de que va a salir', async () => {
    montar();
    await escribir('rio');
    expect(await screen.findByText(busqueda.biblia.seEnvia)).toBeTruthy();
    expect(enviadas()).toEqual([]);

    await pulsar('Buscar «rio» en la Biblia');
    fireEvent.press(await boton('Juan 7:38'));
    expect(enviadas()).toEqual([['rio']]);
    expect(alAbrir).toHaveBeenCalledWith({
      a: 'pasaje',
      traduccionId: 't1',
      libro: 'JHN',
      capitulo: 7,
      versiculo: 38,
    });

    // Lo siguiente que se escriba no se envía solo.
    await escribir('rios');
    expect(screen.queryByText('Juan 7:38')).toBeNull();
    expect(await boton(BUSCAR_EN_LA_BIBLIA)).toBeTruthy();
    expect(enviadas()).toEqual([['rio']]);
  });

  it('si no llega se dice, y se puede volver a pedir', async () => {
    alBuscarFuera = async () => {
      throw new Error('sin red');
    };
    montar();
    await escribir('rio');
    await buscarEnLaBiblia();
    expect(await screen.findByText(busqueda.biblia.fallida)).toBeTruthy();

    alBuscarFuera = async () => ({ estado: 200, filas: [], codigo: null });
    await buscarEnLaBiblia();
    expect(await screen.findByText(busqueda.biblia.nada)).toBeTruthy();
    expect(screen.queryByText(busqueda.biblia.fallida)).toBeNull();
  });

  it('mientras llega se ve que se busca, y si son demasiados se dice al final', async () => {
    let llega: (valor: Respuesta) => void = () => undefined;
    alBuscarFuera = () => new Promise((resolver) => (llega = resolver));
    montar();
    await escribir('rio');
    await buscarEnLaBiblia();
    expect(await screen.findByText(busqueda.biblia.buscando)).toBeTruthy();

    const cien = Array.from({ length: 100 }, (_, i) => hallado(i + 1));
    await act(async () => llega({ estado: 200, filas: cien, codigo: null }));
    expect(await screen.findAllByText(/^Juan 7:\d+$/)).toHaveLength(3);
    expect(screen.queryByText(busqueda.biblia.demasiados)).toBeNull();
    for (let vez = 0; vez < 5; vez += 1) await pulsar(busqueda.biblia.verMas);
    expect(screen.getAllByText(/^Juan 7:\d+$/)).toHaveLength(100);
    expect(screen.getByText(busqueda.biblia.demasiados)).toBeTruthy();
  });

  it('sin ninguna traducción no se ofrece, y lo propio sale igual', async () => {
    tablas = {};
    await escribirEntrada('El río', 'De siempre');
    montar();
    await escribir('rio');
    expect(await screen.findByText(UNO_SOLO)).toBeTruthy();
    expect(screen.queryByText(busqueda.biblia.titulo)).toBeNull();
  });

  it('una nota se abre entera, no su capítulo', async () => {
    const { id: clave } = await crearRepositorioNotasBiblicas({
      ...sincronizacion,
      claveNotas: () => claveDeDominio('notaBiblica'),
      claveHash,
    }).guardar({
      texto: 'Un río',
      libro: 'JHN',
      capitulo: 7,
      versiculoInicio: 38,
      versiculoFin: null,
    });
    montar();
    await escribir('rio');
    await boton(BUSCAR_EN_LA_BIBLIA);
    await pulsar('Juan 7:38');
    expect(alAbrir).toHaveBeenCalledWith({ a: 'registro', tipo: 'bible_notes', clave });
  });
});

describe('con la Biblia descargada', () => {
  const traduccion: Traduccion = {
    id: 't1',
    codigo: 'prueba',
    nombre: 'Traducción de prueba',
    idioma: 'es',
    editor: null,
    disponibleSinConexion: true,
    revision: '2026-07-01',
  };
  const libro = {
    codigo: 'JHN',
    nombre: 'Juan',
    testamento: 'nuevo',
    orden: 43,
    capitulos: 1,
  } as const;
  const texto = (numero: number, uno: string): Versiculo => ({
    libro: 'JHN',
    capitulo: 1,
    numero,
    texto: uno,
  });

  beforeEach(async () => {
    const guardada = crearRepositorioBibliaGuardada({
      ...sincronizacion,
      claveNotas: () => claveDeDominio('notaBiblica'),
      claveHash,
    });
    const biblia = {
      traduccion,
      libros: [libro],
      traidos: [],
      retirada: false,
      comprobadaEn: new Date().toISOString(),
    };
    await guardada.anotar(biblia);
    await guardada.guardarLibro({
      biblia,
      libro: libro.codigo,
      versiculos: [texto(1, 'Un río de ejemplo'), texto(2, 'Un monte de ejemplo')],
      sigueHaciendoFalta: () => true,
    });
  });

  it('se busca aquí, también sin conexión, y no se envía nada', async () => {
    mockPeticion.mockRejectedValue(new Error('sin red'));
    montar();
    await escribir('rio');
    expect(await screen.findByText(busqueda.biblia.aqui)).toBeTruthy();
    await buscarEnLaBiblia();
    expect(await boton('Juan 1:1')).toBeTruthy();

    // Ya abierta, sigue mientras se escribe: no hay nada que enviar.
    await escribir('monte');
    expect(await boton('Juan 1:2')).toBeTruthy();
    expect(screen.queryByText('Juan 1:1')).toBeNull();
    expect(enviadas()).toEqual([]);
  });

  it('volver a mirar no abre la Biblia entera otra vez', async () => {
    const listar = jest.spyOn(sincronizacion.almacen, 'listarDescargas');
    const aperturas = () => listar.mock.calls.filter(([tipo]) => tipo === tipoDeTexto('t1')).length;
    montar();
    await escribir('rio');
    await buscarEnLaBiblia();
    await boton('Juan 1:1');
    await escribir('monte');
    await boton('Juan 1:2');
    // Pasa al desbloquear la aplicación.
    await act(async () => void (await consultas.invalidateQueries()));
    expect(await boton('Juan 1:2')).toBeTruthy();
    expect(aperturas()).toBe(1);
  });

  it('si no se puede leer, no echa la culpa a la conexión', async () => {
    const { listarDescargas } = sincronizacion.almacen;
    const espia = jest
      .spyOn(sincronizacion.almacen, 'listarDescargas')
      .mockImplementation(async (tipo) => {
        if (tipo === tipoDeTexto('t1')) throw new Error('SQLITE_CORRUPT');
        return listarDescargas(tipo);
      });
    montar();
    await escribir('rio');
    await buscarEnLaBiblia();
    expect(await screen.findByText(busqueda.biblia.fallidaAqui)).toBeTruthy();
    espia.mockRestore();
    await buscarEnLaBiblia();
    expect(await boton('Juan 1:1')).toBeTruthy();
    await esperarQueSeVaya(() => screen.queryByText(busqueda.biblia.fallidaAqui));
  });
});

describe('lo publicado', () => {
  it('planes y sermones, con el nombre del plan en lo que se escribió en él', async () => {
    tablas = {
      reading_plans: [
        {
          id: 'p1',
          creator_type: 'qfaith',
          title: 'Una semana junto al río',
          description: 'Siete lecturas',
          language_code: 'es',
          duration_days: 7,
          is_premium: false,
        },
      ],
    };
    montar();
    await escribir('rio');
    await pulsar('Una semana junto al río');
    expect(alAbrir).toHaveBeenCalledWith({ a: 'modulo', modulo: 'planes' });
  });
});

it('en inglés, los temas y los libros se buscan por su nombre en inglés', async () => {
  await usarIdioma('en');
  await escribirEntrada('Tomorrow', 'I worry about it');
  montar();
  const campo = await screen.findByLabelText('What you want to find');
  await act(async () => void fireEvent.changeText(campo, 'anxiety'));
  expect(await screen.findByText('Tomorrow')).toBeTruthy();
  // Y un plan de lectura que va de eso, que también está en el teléfono.
  expect(screen.getByText('Reading plans')).toBeTruthy();
  await act(async () => void fireEvent.changeText(campo, 'john 3'));
  expect(await screen.findByRole('button', { name: 'John 3' })).toBeTruthy();
  screen.unmount();
  await usarIdioma('es');
});
