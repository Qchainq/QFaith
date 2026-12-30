// Traer una traducción al teléfono, sin pantalla: qué se pide, qué se guarda y qué
// pasa cuando se corta. El cifrado es el de verdad.
import { crearAlmacenEnMemoria } from '@shared/database/almacenEnMemoria';
import type { AlmacenLocal } from '@shared/database/tipos';
import { ErrorApp } from '@shared/errores/erroresApp';
import {
  bloquear,
  claveDeDominio,
  clavesDerivadas,
  inicializarCuenta,
  olvidarDispositivo,
} from '@shared/services/keys/servicioClaves';
import { llaveDePrueba } from '@shared/testing/llave';

import type { Libro, Traduccion, Versiculo } from '../models/biblia';
import {
  estaEntera,
  juntarTraducciones,
  librosPorTraer,
  situacionDeDescarga,
  type BibliaGuardada,
} from '../models/bibliaGuardada';
import {
  crearRepositorioBibliaGuardada,
  TIPO_BIBLIA_GUARDADA,
  tipoDeTexto,
  type RepositorioBibliaGuardada,
} from '../repositories/repositorioBibliaGuardada';
import { pedirBiblia, traerBiblias } from '../use-cases/descargarBiblia';
import { leerCapitulo, listarLibros } from '../use-cases/lecturaBiblia';

const USUARIO = 'usuario-1';
const HOY = new Date('2026-08-01T10:00:00.000Z');
const DENTRO_DE_DOS_DIAS = new Date('2026-08-03T10:00:00.000Z');

const traduccion = (id: string, cambio: Partial<Traduccion> = {}): Traduccion => ({
  id,
  codigo: id,
  nombre: `Traducción ${id}`,
  idioma: 'es',
  editor: null,
  disponibleSinConexion: true,
  revision: '2026-07-01',
  ...cambio,
});
const libro = (codigo: string, capitulos: number, orden: number): Libro => ({
  codigo,
  nombre: `Libro ${codigo}`,
  testamento: 'antiguo',
  orden,
  capitulos,
});
const LIBROS = [libro('RUT', 4, 8), libro('PSA', 6, 19), libro('JUD', 1, 65)];

const versiculosDe = (codigo: string, capitulos: number): readonly Versiculo[] =>
  Array.from({ length: capitulos * 2 }, (_, i) => ({
    libro: codigo,
    capitulo: Math.floor(i / 2) + 1,
    numero: (i % 2) + 1,
    texto: `Ejemplo ${codigo} ${Math.floor(i / 2) + 1}:${(i % 2) + 1}`,
  }));

const sinRed = () =>
  new ErrorApp({
    codigo: 'RED_NO_DISPONIBLE',
    categoria: 'conectividad',
    claveMensaje: 'errores.sinConexion',
    puedeReintentarse: true,
  });

let almacen: AlmacenLocal;
let guardada: RepositorioBibliaGuardada;
let publicadas: Traduccion[];
const pedidos: string[] = [];
const repositorio = {
  traduccion: jest.fn(async (id: string) => publicadas.find((una) => una.id === id) ?? null),
  libros: jest.fn(async (): Promise<readonly Libro[]> => LIBROS),
  libro: jest.fn(async (cual: { traduccionId: string; libro: string; capitulos: number }) => {
    pedidos.push(`${cual.traduccionId}:${cual.libro}`);
    return versiculosDe(cual.libro, cual.capitulos);
  }),
};

beforeEach(async () => {
  bloquear();
  await olvidarDispositivo(USUARIO);
  await inicializarCuenta({ usuarioId: USUARIO, llave: llaveDePrueba() });
  almacen = crearAlmacenEnMemoria();
  guardada = crearRepositorioBibliaGuardada({
    almacen,
    usuarioId: USUARIO,
    claveNotas: () => claveDeDominio('notaBiblica'),
    claveHash: () => clavesDerivadas().claveHash,
  });
  publicadas = [traduccion('t1'), traduccion('t2')];
  pedidos.length = 0;
  jest.clearAllMocks();
});

const pedir = (id = 't1', ahora = HOY) =>
  pedirBiblia(guardada, { traduccion: traduccion(id), libros: LIBROS }, () => ahora);
const traer = (cambio: Partial<Parameters<typeof traerBiblias>[0]> = {}) =>
  traerBiblias({
    repositorio,
    guardada,
    cancelada: () => false,
    alAvanzar: () => undefined,
    ahora: () => HOY,
    ...cambio,
  });
const laUnica = async (): Promise<BibliaGuardada> => {
  const [unica] = await guardada.listar();
  if (unica === undefined) throw new Error('no hay ninguna');
  return unica;
};
const textos = async (id = 't1') => (await almacen.listarDescargas(tipoDeTexto(id))).length;

describe('pedirla', () => {
  it('lo anota sin usar la red', async () => {
    await pedir();

    expect(await laUnica()).toEqual({
      traduccion: traduccion('t1'),
      libros: LIBROS,
      traidos: [],
      retirada: false,
      comprobadaEn: HOY.toISOString(),
    });
    expect(repositorio.traduccion).not.toHaveBeenCalled();
    expect(repositorio.libro).not.toHaveBeenCalled();
  });

  it('si su licencia no lo permite, no se puede', async () => {
    await expect(
      pedirBiblia(guardada, {
        traduccion: traduccion('t1', { disponibleSinConexion: false }),
        libros: LIBROS,
      }),
    ).rejects.toMatchObject({ claveMensaje: 'biblia.descarga.noPermitida' });
    expect(await guardada.listar()).toEqual([]);
  });

  it('sin saber sus libros tampoco: parecería entera sin tener nada', async () => {
    await expect(
      pedirBiblia(guardada, { traduccion: traduccion('t1'), libros: [] }),
    ).rejects.toThrow();
    expect(await guardada.listar()).toEqual([]);
  });

  it('pedirla dos veces no la empieza de nuevo', async () => {
    await pedir();
    await traer();
    await pedir();

    expect(estaEntera(await laUnica())).toBe(true);
  });
});

describe('traerla', () => {
  it('llega entera, y cada capítulo se lee desde aquí', async () => {
    await pedir();
    await traer();

    expect(estaEntera(await laUnica())).toBe(true);
    expect(await textos()).toBe(11);
    expect(await guardada.capitulo({ traduccionId: 't1', libro: 'PSA', capitulo: 3 })).toEqual([
      { libro: 'PSA', capitulo: 3, numero: 1, texto: 'Ejemplo PSA 3:1' },
      { libro: 'PSA', capitulo: 3, numero: 2, texto: 'Ejemplo PSA 3:2' },
    ]);
    expect(await guardada.libros('t1')).toEqual(LIBROS);
  });

  it('va diciendo cuánto lleva', async () => {
    const avances: number[] = [];
    await pedir();
    await traer({ alAvanzar: ({ traidos }) => avances.push(traidos.length) });

    expect(avances).toEqual([1, 2, 3]);
  });

  it('si se corta, lo que llegó se queda y después sigue por donde iba', async () => {
    await pedir();
    repositorio.libro.mockImplementationOnce(async () => versiculosDe('RUT', 4));
    repositorio.libro.mockRejectedValueOnce(sinRed());
    await expect(traer()).rejects.toMatchObject({ categoria: 'conectividad' });

    expect((await laUnica()).traidos).toEqual(['RUT']);
    expect(await guardada.capitulo({ traduccionId: 't1', libro: 'RUT', capitulo: 1 })).toHaveLength(
      2,
    );

    pedidos.length = 0;
    await traer();
    expect(pedidos).toEqual(['t1:PSA', 't1:JUD']);
    expect(estaEntera(await laUnica())).toBe(true);
  });

  it('con todo aquí no pide nada', async () => {
    await pedir();
    await traer();
    jest.clearAllMocks();
    await traer();

    expect(repositorio.libro).not.toHaveBeenCalled();
    expect(repositorio.traduccion).not.toHaveBeenCalled();
  });

  it('que una falle no deja sin la otra', async () => {
    await pedir('t1');
    await pedir('t2');
    repositorio.libro.mockRejectedValueOnce(sinRed());
    await expect(traer()).rejects.toMatchObject({ categoria: 'conectividad' });

    const [primera, segunda] = await guardada.listar();
    expect([primera, segunda].map((una) => una?.traidos.length)).toEqual([0, 3]);
  });

  it('un libro que no cabe no consta como que está, ni a medias', async () => {
    await pedir();
    const espia = jest
      .spyOn(almacen, 'guardarDescargas')
      .mockRejectedValueOnce(new Error('SQLITE_FULL'));
    await expect(traer()).rejects.toThrow('SQLITE_FULL');

    expect((await laUnica()).traidos).toEqual([]);
    expect(await textos()).toBe(0);
    // Todo el libro, y que ya está, de una vez.
    expect(espia.mock.calls[0]?.[0]).toHaveLength(4 + 1);
  });
});

describe('dejar de traerla', () => {
  it('cancelada mientras llegaba un libro, ese ya no se guarda', async () => {
    let cancelada = false;
    await pedir();
    repositorio.libro.mockImplementationOnce(async () => {
      cancelada = true;
      return versiculosDe('RUT', 4);
    });
    await traer({ cancelada: () => cancelada });

    expect((await laUnica()).traidos).toEqual([]);
    expect(repositorio.libro).toHaveBeenCalledTimes(1);
  });

  it('cancelada mientras se cifraba, tampoco', async () => {
    let veces = 0;
    await pedir();
    // Al volver de la red todavía no; entre un capítulo y otro, sí.
    await traer({ cancelada: () => (veces += 1) > 3 });

    expect(await textos()).toBe(0);
    expect((await laUnica()).traidos).toEqual([]);
  });

  it('quitarla se lleva todo su texto y deja la otra', async () => {
    await pedir('t1');
    await pedir('t2');
    await traer();
    await guardada.quitar('t1');

    expect((await laUnica()).traduccion.id).toBe('t2');
    expect(await textos('t1')).toBe(0);
    expect(await textos('t2')).toBe(11);
  });

  it('bloqueada a medio cifrar, falla: con la clave ya borrada no se guarda nada', async () => {
    await pedir();
    repositorio.libro.mockImplementationOnce(async () => {
      setTimeout(bloquear, 0);
      return versiculosDe('RUT', 4);
    });
    await expect(traer()).rejects.toThrow();

    expect(await textos()).toBe(0);
  });
});

describe('si se corrige su texto', () => {
  const corregida = () => [traduccion('t1', { revision: '2026-08-02' })];
  const primero = async () =>
    (await guardada.capitulo({ traduccionId: 't1', libro: 'JUD', capitulo: 1 }))?.[0]?.texto;
  beforeEach(async () => {
    await pedir();
    await traer();
    jest.clearAllMocks();
    pedidos.length = 0;
  });

  it('se baja de nuevo, y mientras llega se lee lo que había', async () => {
    publicadas = corregida();
    const antes: (string | undefined)[] = [];
    const llevaba: number[] = [];
    const libro = async (cual: { readonly libro: string; readonly capitulos: number }) => {
      pedidos.push(cual.libro);
      antes.push(await primero());
      return versiculosDe(cual.libro, cual.capitulos).map((uno) => ({
        ...uno,
        texto: 'Corregido',
      }));
    };
    await traer({
      repositorio: { ...repositorio, libro },
      ahora: () => DENTRO_DE_DOS_DIAS,
      alAvanzar: ({ traidos }) => llevaba.push(traidos.length),
    });

    expect(pedidos).toEqual(['RUT', 'PSA', 'JUD']);
    expect(antes).toEqual(Array(3).fill('Ejemplo JUD 1:1'));
    expect(llevaba).toEqual([0, 1, 2, 3]);
    expect(await primero()).toBe('Corregido');
    expect(await laUnica()).toMatchObject({ traduccion: { revision: '2026-08-02' } });

    // Una vez.
    jest.clearAllMocks();
    await traer({ ahora: () => new Date('2026-08-06T10:00:00.000Z') });
    expect(repositorio.traduccion).toHaveBeenCalledTimes(1);
    expect(repositorio.libro).not.toHaveBeenCalled();
  });

  it('si se corta, sigue por donde iba aunque ya no toque preguntar', async () => {
    publicadas = corregida();
    repositorio.libro.mockImplementationOnce(async (cual) =>
      versiculosDe(cual.libro, cual.capitulos),
    );
    repositorio.libro.mockRejectedValueOnce(sinRed());
    await expect(traer({ ahora: () => DENTRO_DE_DOS_DIAS })).rejects.toThrow();
    pedidos.length = 0;
    await traer({ ahora: () => DENTRO_DE_DOS_DIAS });

    expect(pedidos).toEqual(['t1:PSA', 't1:JUD']);
    expect(estaEntera(await laUnica())).toBe(true);
  });

  it('también los libros: el nombre, y los que se añadan', async () => {
    publicadas = corregida();
    const nuevos = [...LIBROS, libro('REV', 2, 66)];
    repositorio.libros.mockResolvedValueOnce(nuevos);
    await traer({ ahora: () => DENTRO_DE_DOS_DIAS });

    expect(await guardada.libros('t1')).toEqual(nuevos);
    expect(estaEntera(await laUnica())).toBe(true);
  });

  it('lo bajado antes de que se supiera su revisión se baja una vez más', async () => {
    const { traduccion: suya, ...resto } = await laUnica();
    const { revision: _, ...sinRevision } = suya;
    await guardada.anotar({ ...resto, traduccion: sinRevision as Traduccion });
    expect(await laUnica()).toMatchObject({ traduccion: { revision: '' } });

    await traer({ ahora: () => DENTRO_DE_DOS_DIAS });
    expect(repositorio.libro).toHaveBeenCalledTimes(3);
  });

  it('a medio publicar no se cambia la que hay por una vacía', async () => {
    publicadas = corregida();
    repositorio.libros.mockResolvedValueOnce([]);
    await traer({ ahora: () => DENTRO_DE_DOS_DIAS });

    expect(await laUnica()).toMatchObject({ libros: LIBROS, comprobadaEn: HOY.toISOString() });
    expect(estaEntera(await laUnica())).toBe(true);
    // Y al publicarse del todo, llega.
    await traer({ ahora: () => DENTRO_DE_DOS_DIAS });
    expect(repositorio.libro).toHaveBeenCalledTimes(3);
  });

  it('y si además estaba a medio bajar, lo que falte no cuenta como corregido', async () => {
    await guardada.anotar({ ...(await laUnica()), traidos: ['RUT', 'PSA'] });
    publicadas = corregida();
    repositorio.libros.mockResolvedValueOnce([]);
    await traer({ ahora: () => DENTRO_DE_DOS_DIAS });

    expect(estaEntera(await laUnica())).toBe(true);
    expect(await laUnica()).toMatchObject({ traduccion: { revision: '2026-07-01' } });
  });

  it('cancelada mientras preguntaba por los libros, no toca nada', async () => {
    publicadas = corregida();
    let cancelada = false;
    repositorio.libros.mockImplementationOnce(async () => {
      cancelada = true;
      return LIBROS;
    });
    await traer({ ahora: () => DENTRO_DE_DOS_DIAS, cancelada: () => cancelada });

    expect(repositorio.libro).not.toHaveBeenCalled();
    expect(await laUnica()).toMatchObject({ traduccion: { revision: '2026-07-01' } });
  });
});

describe('si la licencia cambia', () => {
  const conUnaDescargada = async () => {
    await pedir();
    await traer();
    jest.clearAllMocks();
  };

  it('una vez al día pregunta si se puede seguir teniendo, y si se puede no cambia nada', async () => {
    await conUnaDescargada();
    publicadas = [traduccion('t1', { nombre: 'Con otro nombre' })];
    await traer({ ahora: () => DENTRO_DE_DOS_DIAS });

    expect(repositorio.traduccion).toHaveBeenCalledTimes(1);
    expect(repositorio.libro).not.toHaveBeenCalled();
    expect(await laUnica()).toMatchObject({
      traduccion: { nombre: 'Con otro nombre' },
      comprobadaEn: DENTRO_DE_DOS_DIAS.toISOString(),
    });
    // Y ya no vuelve a preguntar hasta mañana.
    await traer({ ahora: () => DENTRO_DE_DOS_DIAS });
    expect(repositorio.traduccion).toHaveBeenCalledTimes(1);
  });

  it.each([
    [
      'ya no se puede tener sin conexión',
      () => [traduccion('t1', { disponibleSinConexion: false })],
    ],
    ['ya no se publica', () => []],
  ])('%s: se quita de aquí y queda dicho', async (_, publicado) => {
    await conUnaDescargada();
    publicadas = publicado();
    const avisos: BibliaGuardada[] = [];
    await traer({ ahora: () => DENTRO_DE_DOS_DIAS, alAvanzar: (una) => avisos.push(una) });

    expect(await textos()).toBe(0);
    expect(await laUnica()).toMatchObject({ retirada: true, traidos: [] });
    expect(avisos).toHaveLength(1);
    expect(estaEntera(await laUnica())).toBe(false);
    expect(await guardada.libros('t1')).toBeNull();

    // Ni se vuelve a preguntar ni a bajar.
    jest.clearAllMocks();
    await traer({ ahora: () => DENTRO_DE_DOS_DIAS });
    expect(repositorio.traduccion).not.toHaveBeenCalled();
    expect(repositorio.libro).not.toHaveBeenCalled();
  });

  it('si no contesta nadie, no se quita nada', async () => {
    await conUnaDescargada();
    repositorio.traduccion.mockRejectedValueOnce(sinRed());
    await expect(traer({ ahora: () => DENTRO_DE_DOS_DIAS })).rejects.toThrow();

    expect(estaEntera(await laUnica())).toBe(true);
    expect(await textos()).toBe(11);
  });

  it('si vuelve a permitirse, se puede pedir otra vez', async () => {
    await conUnaDescargada();
    publicadas = [];
    await traer({ ahora: () => DENTRO_DE_DOS_DIAS });
    publicadas = [traduccion('t1')];
    await pedir('t1', DENTRO_DE_DOS_DIAS);
    await traer({ ahora: () => DENTRO_DE_DOS_DIAS });

    expect(estaEntera(await laUnica())).toBe(true);
  });

  it('un reloj que se atrasa no da un permiso eterno', async () => {
    await pedir('t1', DENTRO_DE_DOS_DIAS);
    await traer({ ahora: () => HOY });

    expect(repositorio.traduccion).toHaveBeenCalledTimes(1);
  });

  it('cancelada mientras preguntaba, no toca nada', async () => {
    await conUnaDescargada();
    let cancelada = false;
    repositorio.traduccion.mockImplementationOnce(async () => {
      cancelada = true;
      return null;
    });
    await traer({ ahora: () => DENTRO_DE_DOS_DIAS, cancelada: () => cancelada });

    expect((await laUnica()).retirada).toBe(false);
    expect(await textos()).toBe(11);
  });
});

describe('en el teléfono', () => {
  it('no queda nada legible', async () => {
    await pedir();
    await traer();

    const todo = JSON.stringify([
      ...(await almacen.listarDescargas(TIPO_BIBLIA_GUARDADA)),
      ...(await almacen.listarDescargas(tipoDeTexto('t1'))),
    ]);
    expect(todo).not.toMatch(/Ejemplo|Traducción|Libro/);
  });

  it('lo que no se puede abrir cuenta como que no está', async () => {
    await pedir();
    await traer();
    const [capitulo] = await almacen.listarDescargas(tipoDeTexto('t1'));
    const [ficha] = await almacen.listarDescargas(TIPO_BIBLIA_GUARDADA);
    if (capitulo === undefined || ficha === undefined) throw new Error('faltan');
    // Un sobre en el sitio de otro: el cifrado lo ata a su capítulo.
    await almacen.guardarDescargas([
      { ...capitulo, id: 'PSA.5' },
      { ...ficha, id: 't9' },
    ]);

    expect(await guardada.capitulo({ traduccionId: 't1', libro: 'PSA', capitulo: 5 })).toBeNull();
    expect(await guardada.libros('t9')).toBeNull();
    expect(await guardada.listar()).toHaveLength(1);
  });

  it('bloqueada no dice que no haya nada: falla', async () => {
    await pedir();
    bloquear();

    await expect(guardada.listar()).rejects.toThrow();
  });
});

describe('leer', () => {
  const LUGAR = { traduccionId: 't1', libro: 'RUT', capitulo: 1 };
  const fuera = {
    libros: jest.fn(async () => [libro('OTR', 1, 1)]),
    capitulo: jest.fn(async () => [
      { libro: 'RUT', capitulo: 1, numero: 1, texto: 'Llegado de fuera' },
    ]),
  };
  const fuentes = () => ({ repositorio: fuera, guardada });

  it('lo que está aquí no se pide', async () => {
    await pedir();
    await traer();

    expect((await leerCapitulo(fuentes(), LUGAR))[0]?.texto).toBe('Ejemplo RUT 1:1');
    expect(await listarLibros(fuentes(), 't1')).toEqual(LIBROS);
    expect(fuera.capitulo).not.toHaveBeenCalled();
    expect(fuera.libros).not.toHaveBeenCalled();
  });

  it('lo que no está, sí', async () => {
    expect((await leerCapitulo(fuentes(), LUGAR))[0]?.texto).toBe('Llegado de fuera');
    expect((await listarLibros(fuentes(), 't1'))[0]?.codigo).toBe('OTR');
  });

  it('a media descarga, los libros que faltan se siguen pidiendo', async () => {
    await pedir();
    repositorio.libro.mockImplementationOnce(async () => versiculosDe('RUT', 4));
    repositorio.libro.mockRejectedValueOnce(sinRed());
    await expect(traer()).rejects.toThrow();

    await leerCapitulo(fuentes(), LUGAR);
    expect(fuera.capitulo).not.toHaveBeenCalled();
    await leerCapitulo(fuentes(), { ...LUGAR, libro: 'PSA' });
    expect(fuera.capitulo).toHaveBeenCalledTimes(1);
  });

  it('si el teléfono no puede leer lo suyo, se pide', async () => {
    jest.spyOn(almacen, 'obtenerDescarga').mockRejectedValue(new Error('disco roto'));

    expect((await leerCapitulo(fuentes(), LUGAR))[0]?.texto).toBe('Llegado de fuera');
    expect((await listarLibros(fuentes(), 't1'))[0]?.codigo).toBe('OTR');
  });
});

describe('cómo va', () => {
  const ficha = (traidos: string[], cambio: Partial<BibliaGuardada> = {}): BibliaGuardada => ({
    traduccion: traduccion('t1'),
    libros: LIBROS,
    traidos,
    retirada: false,
    comprobadaEn: HOY.toISOString(),
    ...cambio,
  });

  it('solo se ofrece si la licencia lo permite', () => {
    const no = traduccion('t1', { disponibleSinConexion: false });
    expect(situacionDeDescarga(traduccion('t1'), undefined, 'enMarcha')).toEqual({
      nombre: 'disponible',
    });
    expect(situacionDeDescarga(no, undefined, 'enMarcha')).toBeNull();
    expect(situacionDeDescarga(no, ficha([], { retirada: true }), 'enMarcha')).toBeNull();
    // Y si vuelve a permitirse, se vuelve a ofrecer.
    expect(
      situacionDeDescarga(traduccion('t1'), ficha([], { retirada: true }), 'enMarcha'),
    ).toEqual({ nombre: 'disponible' });
  });

  it('cuenta los libros, y mide por capítulos', () => {
    expect(situacionDeDescarga(traduccion('t1'), ficha(['RUT', 'JUD']), 'enPausa')).toEqual({
      nombre: 'enPausa',
      traidos: 2,
      total: 3,
      parte: expect.closeTo(5 / 11),
    });
  });

  it('entera lo está vaya como vaya lo demás', () => {
    const todos = ['RUT', 'PSA', 'JUD'];
    expect(situacionDeDescarga(traduccion('t1'), ficha(todos), 'fallida')).toEqual({
      nombre: 'entera',
    });
    expect(librosPorTraer(ficha(todos))).toEqual([]);
  });

  it('junta las de fuera con las de aquí, sin repetir y por su nombre', () => {
    const deAqui = [
      ficha([], { traduccion: traduccion('t1', { nombre: 'De antes' }) }),
      ficha([], { traduccion: traduccion('t0') }),
      ficha([], { traduccion: traduccion('t8'), retirada: true }),
    ];
    const juntas = juntarTraducciones([traduccion('t2'), traduccion('t1')], deAqui);
    expect(juntas.map(({ nombre }) => nombre)).toEqual([
      'Traducción t0',
      'Traducción t1',
      'Traducción t2',
    ]);
    expect(juntarTraducciones([], deAqui)).toHaveLength(2);
  });
});

describe('recorrerla entera', () => {
  const recorrer = async (biblia: BibliaGuardada): Promise<string[]> => {
    const vistos: string[] = [];
    await guardada.recorrer(biblia, async (versiculos) => {
      vistos.push(versiculos.map(({ texto }) => texto).join(' | '));
    });
    return vistos;
  };

  it('en el orden en que se lee, y no en el que se guardó', async () => {
    await pedir();
    await traer();
    const biblia = await laUnica();

    const vistos = await recorrer({ ...biblia, libros: [...biblia.libros].reverse() });

    expect(vistos).toHaveLength(11);
    expect(vistos[0]).toBe('Ejemplo RUT 1:1 | Ejemplo RUT 1:2');
    expect(vistos[4]).toBe('Ejemplo PSA 1:1 | Ejemplo PSA 1:2');
    expect(vistos[10]).toBe('Ejemplo JUD 1:1 | Ejemplo JUD 1:2');
  });

  it('lo que falte se salta', async () => {
    await pedir();
    await traer();
    await almacen.quitarDescargas([{ tipo: tipoDeTexto('t1'), id: 'PSA.2' }]);
    expect(await recorrer(await laUnica())).toHaveLength(10);
  });

  it('un capítulo estropeado no impide buscar en los demás', async () => {
    await pedir();
    await traer();
    const estropeado = await almacen.obtenerDescarga(tipoDeTexto('t1'), 'PSA.2');
    await almacen.guardarDescargas([
      { ...estropeado!, sobre: { ...estropeado!.sobre, encryptedPayload: 'AAAA' } },
    ]);
    expect((await recorrer(await laUnica())).filter((uno) => uno !== '')).toHaveLength(10);
  });

  it('con la aplicación bloqueada no se da por vacía', async () => {
    await pedir();
    await traer();
    const biblia = await laUnica();
    bloquear();
    await expect(recorrer(biblia)).rejects.toMatchObject({ codigo: 'SESION_BLOQUEADA' });
  });
});
