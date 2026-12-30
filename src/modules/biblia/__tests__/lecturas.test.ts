// Las últimas lecturas: qué se guarda, cómo se ordena y que no se quede a la vista.
import { crearAlmacenEnMemoria } from '@shared/database/almacenEnMemoria';
import type { AlmacenLocal } from '@shared/database/tipos';
import { crearClaveContenido } from '@shared/services/crypto/servicioCriptografia';
import type { ClaveContenido } from '@shared/services/crypto/tipos';

import { lasDemas, type Lugar, type Traduccion } from '../models/biblia';
import {
  conLectura,
  lecturasPorDia,
  MAXIMO_DE_LECTURAS,
  ultimasSinRepetir,
  type Lectura,
} from '../models/lecturas';
import { crearRepositorioLecturas, TIPO_LECTURAS } from '../repositories/repositorioLecturas';

const en = (libro: string, capitulo: number, traduccionId = 't1'): Lugar => ({
  traduccionId,
  libro,
  capitulo,
});
const leida = (lugar: Lugar, leidaEn: string): Lectura => ({ ...lugar, leidaEn });
const cuales = (lecturas: readonly Lectura[]) =>
  lecturas.map(({ traduccionId, libro, capitulo }) => `${traduccionId} ${libro} ${capitulo}`);

// Las pruebas corren con la hora de Bogotá: cinco menos que en UTC.
const EL_27_TEMPRANO = '2026-12-27T12:00:00.000Z';
const EL_27_DE_NOCHE = '2026-12-28T03:00:00.000Z';
const EL_28 = '2026-12-28T14:00:00.000Z';

describe('lo último que se ha leído', () => {
  it('lo de ahora va primero', () => {
    const lecturas = conLectura([leida(en('RUT', 1), EL_27_TEMPRANO)], en('JHN', 3), EL_28);
    expect(lecturas).toEqual([leida(en('JHN', 3), EL_28), leida(en('RUT', 1), EL_27_TEMPRANO)]);
  });

  it('el mismo capítulo está una vez al día, con el día de quien lee y no el de Londres', () => {
    const antes = [leida(en('JHN', 3), EL_27_TEMPRANO), leida(en('RUT', 1), EL_27_TEMPRANO)];

    const esaNoche = conLectura(antes, en('RUT', 1), EL_27_DE_NOCHE);
    expect(cuales(esaNoche)).toEqual(['t1 RUT 1', 't1 JHN 3']);

    expect(cuales(conLectura(esaNoche, en('RUT', 1), EL_28))).toEqual([
      't1 RUT 1',
      't1 RUT 1',
      't1 JHN 3',
    ]);
  });

  it('en otra traducción, o en otro capítulo, es otra lectura', () => {
    const lecturas = [leida(en('RUT', 1), EL_28)];
    expect(conLectura(lecturas, en('RUT', 1, 't2'), EL_28)).toHaveLength(2);
    expect(conLectura(lecturas, en('RUT', 2), EL_28)).toHaveLength(2);
  });

  it('en la portada cada capítulo sale una vez, por la última, y sin el que ya se propone', () => {
    const lecturas = [
      leida(en('RUT', 2), EL_28),
      leida(en('JHN', 3, 't2'), EL_28),
      leida(en('JHN', 3), EL_27_DE_NOCHE),
      leida(en('RUT', 2), EL_27_TEMPRANO),
      leida(en('RUT', 1), EL_27_TEMPRANO),
    ];
    expect(cuales(ultimasSinRepetir(lecturas, { libro: 'RUT', capitulo: 2 }))).toEqual([
      't2 JHN 3',
      't1 RUT 1',
    ]);
    expect(cuales(ultimasSinRepetir(lecturas, null))).toEqual(['t1 RUT 2', 't2 JHN 3', 't1 RUT 1']);
  });

  it('no guarda más de la cuenta: se va lo más antiguo', () => {
    let lecturas: readonly Lectura[] = [];
    for (let i = 1; i <= MAXIMO_DE_LECTURAS + 1; i += 1) {
      lecturas = conLectura(lecturas, en('PSA', i), EL_28);
    }
    expect(lecturas).toHaveLength(MAXIMO_DE_LECTURAS);
    expect(lecturas[0]?.capitulo).toBe(MAXIMO_DE_LECTURAS + 1);
    expect(lecturas.at(-1)?.capitulo).toBe(2);
  });

  it('solo se queda con dónde, no con lo demás que venga', () => {
    const [una] = conLectura([], { ...en('RUT', 1), versiculo: 5 } as Lugar, EL_28);
    expect(una).toEqual(leida(en('RUT', 1), EL_28));
  });

  it('cuántos versículos tiene, si se sabe', () => {
    const [una] = conLectura([], { ...en('RUT', 1), versiculos: 22 }, EL_28);
    expect(una?.versiculos).toBe(22);
  });

  it('por días, en el orden en que se leyó', () => {
    const dias = lecturasPorDia([
      leida(en('JHN', 4), EL_28),
      leida(en('JHN', 3), EL_27_DE_NOCHE),
      leida(en('RUT', 1), EL_27_TEMPRANO),
    ]);
    expect(dias.map(({ dia, lecturas }) => [dia, cuales(lecturas)])).toEqual([
      ['2026-12-28', ['t1 JHN 4']],
      ['2026-12-27', ['t1 JHN 3', 't1 RUT 1']],
    ]);
    expect(lecturasPorDia([])).toEqual([]);
  });
});

describe('guardadas', () => {
  let almacen: AlmacenLocal;
  const clave = crearClaveContenido('notaBiblica');
  const bloqueada = (): ClaveContenido => {
    throw new Error('bloqueada');
  };
  const repositorio = (usuarioId = 'usuario-1', claveNotas: () => ClaveContenido = () => clave) =>
    crearRepositorioLecturas({
      almacen,
      usuarioId,
      claveNotas,
      claveHash: () => new Uint8Array(32).fill(7),
    });
  beforeEach(() => {
    almacen = crearAlmacenEnMemoria();
  });

  it('se leen después, y la última va primero', async () => {
    expect(await repositorio().listar()).toEqual([]);
    await repositorio().anotar(en('RUT', 1));
    await repositorio().anotar(en('JHN', 3));
    expect(cuales(await repositorio().listar())).toEqual(['t1 JHN 3', 't1 RUT 1']);
  });

  it('en claro no se ve qué se leyó, ni cuándo, ni cuántas hay; y no se sube', async () => {
    await repositorio().anotar(en('RUT', 1));
    await repositorio().anotar(en('JHN', 3));

    const guardado = await almacen.listarDescargas(TIPO_LECTURAS);
    expect(guardado).toHaveLength(1);
    const { sobre, ...enClaro } = guardado[0]!;
    expect(enClaro).toEqual({ tipo: TIPO_LECTURAS, id: 'ultimas', descargadoEn: '' });
    // Sueltas: en un texto cifrado, tres letras seguidas salen por casualidad.
    expect(JSON.stringify(sobre)).not.toMatch(/\bRUT\b|\bJHN\b|leidaEn/);
    expect(await almacen.pendientesDeEnvio()).toEqual([]);
  });

  it('de otra persona, o estropeadas, es como si no hubiera', async () => {
    await repositorio().anotar(en('RUT', 1));
    expect(await repositorio('usuario-2').listar()).toEqual([]);

    const otra = crearClaveContenido('notaBiblica');
    expect(await repositorio('usuario-1', () => otra).listar()).toEqual([]);
  });

  it('con la aplicación bloqueada falla: no dice que no hay, ni se lleva las de antes', async () => {
    await repositorio().anotar(en('RUT', 1));
    const cerrado = repositorio('usuario-1', bloqueada);
    await expect(cerrado.listar()).rejects.toThrow('bloqueada');
    await expect(cerrado.anotar(en('JHN', 3))).rejects.toThrow('bloqueada');
    expect(cuales(await repositorio().listar())).toEqual(['t1 RUT 1']);
  });

  it('al borrarlas no queda nada, y lo demás del teléfono sigue', async () => {
    await repositorio().anotar(en('RUT', 1));
    const [lecturas] = await almacen.listarDescargas(TIPO_LECTURAS);
    await almacen.guardarDescargas([{ ...lecturas!, tipo: 'bible_translations', id: 't1' }]);

    await repositorio().borrar();

    expect(await almacen.listarDescargas(TIPO_LECTURAS)).toEqual([]);
    expect(await almacen.listarDescargas('bible_translations')).toHaveLength(1);
  });
});

it('se compara primero con las del mismo idioma, y nunca con la que se lee', () => {
  const traduccion = (id: string, idioma: string): Traduccion => ({
    id,
    codigo: id,
    nombre: id,
    idioma,
    editor: null,
    disponibleSinConexion: false,
    revision: '',
  });
  const [a, b, c, d] = [
    traduccion('a', 'en'),
    traduccion('b', 'es'),
    traduccion('c', 'pt'),
    traduccion('d', 'es'),
  ] as const;
  expect(lasDemas([a, b, c, d], b).map(({ id }) => id)).toEqual(['d', 'a', 'c']);
  expect(lasDemas([b], b)).toEqual([]);
});
