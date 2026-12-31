// Lo que se cuenta de una semana: qué sale, cómo se dice y, sobre todo, qué no se dice nunca.
import i18next from 'i18next';

import type { Renglon } from '@modules/agenda/models/renglon';
import { HOY, loQueHay, marcasDe, metaDePrueba } from '@modules/metas/__tests__/metaDePrueba';
import type { Meta } from '@modules/metas/models/meta';
import { contarMeta, type LoQueHayHecho } from '@modules/metas/use-cases/avance';
import { persona } from '@modules/personas/__tests__/deEjemplo';
import type { EnInicio } from '@modules/personas/use-cases/enInicio';
import { moverDia } from '@shared/i18n/calendario';
import en from '@shared/i18n/locales/en.json';
import es from '@shared/i18n/locales/es.json';

import type { CosaHecha, Hecho } from '../models/progreso';
import { columnasDeLaSemana } from '../use-cases/columnasDeLaSemana';
import { fraseDeLoVivido, loVivido } from '../use-cases/historiaDeLaSemana';
import { loQueCrece } from '../use-cases/loQueCrece';
import { porMarcarHoy } from '../use-cases/porMarcarHoy';
import { siguientePaso, type LoQueSeSabe } from '../use-cases/siguientePaso';

const hace = (dias: number): string => moverDia(HOY, -dias);
const hechos = (que: CosaHecha, ...dias: readonly number[]): readonly Hecho[] =>
  dias.map((cuantos) => {
    const dia = hace(cuantos);
    return { que, dia, cuando: `${dia}T10:00:00.000Z`, de: null };
  });
const contada = (meta: Partial<Meta>, hay: Partial<LoQueHayHecho> = {}) =>
  contarMeta(metaDePrueba(meta), loQueHay(hay));

const traductor = i18next.createInstance();
beforeAll(async () => {
  await traductor.init({
    lng: 'es',
    resources: { es: { translation: es }, en: { translation: en } },
  });
});

describe('las tres columnas', () => {
  const INDICADORES = [
    { que: 'habitos', cuantos: 5 },
    { que: 'lectura', cuantos: 4 },
    { que: 'personas', cuantos: 2 },
  ] as const;
  const cuales = (...de: Parameters<typeof columnasDeLaSemana>) =>
    columnasDeLaSemana(...de).map((una) =>
      una.de === 'meta' ? una.contada.meta.id : una.indicador.que,
    );

  it('antes lo que se ha elegido cuidar, y donde no llega, lo que se ha ido haciendo', () => {
    const caminar = contada({ id: 'caminar' });
    expect(cuales([caminar], INDICADORES)).toEqual(['caminar', 'lectura', 'habitos']);
    expect(cuales([], INDICADORES)).toEqual(['lectura', 'habitos', 'personas']);
    expect(cuales([], [])).toEqual([]);
  });

  it('no dicen lo mismo dos veces', () => {
    const leer = contada({ id: 'leer', clase: 'leer' });
    const plan = contada({ id: 'plan', clase: 'plan' });
    expect(cuales([leer], INDICADORES)).toEqual(['leer', 'habitos', 'personas']);
    expect(cuales([leer, plan], INDICADORES)).toEqual(['leer', 'plan', 'habitos']);
  });

  describe('la oración y el diario tienen su sitio', () => {
    const oracion = (cuantos: number) => ({ que: 'respondidas', cuantos }) as const;
    const diario = (cuantos: number) => ({ que: 'diario', cuantos }) as const;

    it('aunque haya de todo, uno de los dos sale: el que más se haya llevado', () => {
      expect(cuales([], [...INDICADORES, oracion(1)])).toEqual([
        'lectura',
        'respondidas',
        'habitos',
      ]);
      expect(cuales([], [...INDICADORES, diario(1)])).toEqual(['lectura', 'diario', 'habitos']);
      expect(cuales([], [...INDICADORES, oracion(2), diario(3)])[1]).toBe('diario');
      expect(cuales([], [...INDICADORES, oracion(2), diario(2)])[1]).toBe('respondidas');
    });

    it('y los dos, si sobra sitio', () => {
      expect(cuales([], [oracion(1), diario(1)])).toEqual(['respondidas', 'diario']);
    });

    it('las metas siguen yendo antes, y el hueco que dejan es suyo', () => {
      const leer = contada({ id: 'leer', clase: 'leer' });
      const habito = contada({ id: 'habito', clase: 'habito' });
      const escribir = contada({ id: 'escribir', clase: 'diario' });
      const todo = [...INDICADORES, oracion(1), diario(4)];
      expect(cuales([leer, habito], todo)).toEqual(['leer', 'habito', 'diario']);
      // Lo que ya cuenta una meta no se dice dos veces.
      expect(cuales([leer, escribir], todo)).toEqual(['leer', 'escribir', 'respondidas']);
      expect(cuales([leer, habito, escribir], todo)).toEqual(['leer', 'habito', 'escribir']);
    });
  });

  it('tres como mucho', () => {
    const cuatro = ['a', 'b', 'c', 'd'].map((id) => contada({ id }));
    expect(cuales(cuatro, INDICADORES)).toEqual(['a', 'b', 'c']);
  });
});

describe('lo que queda por marcar hoy', () => {
  const habito = (titulo: string, hecho: boolean): Renglon => ({
    de: 'habito',
    id: titulo,
    dia: HOY,
    titulo,
    hora: null,
    horaFin: null,
    lugar: '',
    encargadaA: '',
    hecho,
    tramo: null,
    deCadaDia: true,
  });
  const claves = (
    habitos: readonly Renglon[],
    metas: Parameters<typeof porMarcarHoy>[1],
    marcadas: readonly string[] = [],
  ) =>
    porMarcarHoy(habitos, metas, { hoy: HOY, marcadas: new Set(marcadas) }).map(
      ({ clave, hecho }) => [clave, hecho],
    );

  it('solo lo que no está hecho', () => {
    expect(claves([habito('Orar', false), habito('Leer', true)], [])).toEqual([
      [`habito:Orar:${HOY}`, false],
    ]);
  });

  it('lo que se acaba de marcar aquí se queda, para poder deshacerlo', () => {
    const suya = `habito:Leer:${HOY}`;
    expect(claves([habito('Leer', true)], [], [suya])).toEqual([[suya, true]]);
    // De ayer no cuenta.
    expect(claves([habito('Leer', true)], [], [`habito:Leer:${hace(1)}`])).toEqual([]);
  });

  it('de las metas, las que se apuntan a mano y no han llegado', () => {
    const porPoner = contada({ id: 'caminar', cuanto: 3 });
    const puesta = contada({ id: 'puesta', marcas: marcasDe(HOY) });
    const llego = contada({ id: 'llego', cuanto: 1, marcas: marcasDe(hace(1)) });
    const sola = contada({ id: 'sola', clase: 'leer' });
    expect(claves([], [porPoner, puesta, llego, sola])).toEqual([[`caminar:${HOY}`, false]]);
    // Con la que se apuntó hoy aquí se llegó: también se puede quitar.
    expect(claves([], [puesta], [`puesta:${HOY}`])).toEqual([[`puesta:${HOY}`, true]]);
  });

  it('la de acompañar que ya cuenta por una cita no se marca', () => {
    const conCita = contada(
      { id: 'rosa', clase: 'personas', cuanto: 2 },
      {
        hechos: hechos('encuentros', 0).map((hecho) => ({
          ...hecho,
          de: { tipo: 'agenda_items' as const, id: 'cafe' },
        })),
      },
    );
    expect(claves([], [conCita])).toEqual([]);
  });
});

describe('lo vivido, contado', () => {
  const decir = (idioma: 'es' | 'en', ...de: (readonly Hecho[])[]) =>
    fraseDeLoVivido(traductor.getFixedT(idioma), idioma, loVivido(de.flat()));

  it('se lee como lo contaría una persona', () => {
    const semana = [
      hechos('capitulos', 0, 0, 1),
      hechos('lecturas', 3),
      hechos('encuentros', 1, 2),
      hechos('diario', 1),
    ];
    expect(decir('es', ...semana)).toBe(
      'Estos días abriste la Biblia 3 días, estuviste con alguien 2 veces y escribiste en tu diario.',
    );
    expect(decir('en', ...semana)).toBe(
      'These days you opened the Bible 3 days, spent time with someone 2 times and wrote in your journal.',
    );
  });

  it('cinco hábitos en una tarde son un día, y no cinco', () => {
    expect(loVivido(hechos('habitos', 0, 0, 0, 0, 0))).toEqual([{ parte: 'habitos', cuantos: 1 }]);
  });

  it('de la oración, lo que se respondió, y si no, lo que se escribió', () => {
    const escritas = hechos('peticiones', 0, 1);
    expect(decir('es', escritas)).toBe('Estos días apuntaste 2 peticiones de oración.');
    expect(decir('en', escritas)).toBe('These days you wrote down 2 prayer requests.');
    expect(decir('es', escritas, hechos('oraciones', 0))).toBe(
      'Estos días viste respondida una oración.',
    );
  });

  it('cuatro cosas como mucho; sin nada, no se dice nada', () => {
    const deTodo = [
      ...hechos('capitulos', 0),
      ...hechos('encuentros', 0),
      ...hechos('habitos', 0),
      ...hechos('diario', 0),
      ...hechos('oraciones', 0),
      ...hechos('tareas', 0),
    ];
    expect(loVivido(deTodo).map(({ parte }) => parte)).toEqual([
      'lectura',
      'respondidas',
      'personas',
      'diario',
    ]);
    expect(decir('es')).toBeNull();
  });
});

describe('lo que va creciendo', () => {
  it('más días que en los siete de antes', () => {
    expect(loQueCrece([...hechos('capitulos', 0, 1, 2), ...hechos('lecturas', 8)], HOY)).toEqual([
      { que: 'lectura', como: 'mas', dias: 3, antes: 1 },
    ]);
  });

  it('lo que va a menos no se dice, y lo que empieza tampoco se compara', () => {
    expect(loQueCrece(hechos('diario', 0, 8, 9, 10), HOY)).toEqual([]);
    expect(loQueCrece(hechos('diario', 8, 9), HOY)).toEqual([]);
    expect(loQueCrece(hechos('diario', 0, 1), HOY)).toEqual([]);
    expect(loQueCrece([], HOY)).toEqual([]);
  });

  it('lo que ha vuelto, y lo que se mantiene', () => {
    const vuelve = hechos('encuentros', 2, 20);
    const sigue = hechos('habitos', 0, 1, 7, 13);
    expect(loQueCrece([...vuelve, ...sigue], HOY)).toEqual([
      { que: 'personas', como: 'vuelve', dias: 1, antes: 0 },
      { que: 'habitos', como: 'sigue', dias: 2, antes: 2 },
    ]);
    // Una vez y otra vez no son una costumbre.
    expect(loQueCrece(hechos('habitos', 0, 7), HOY)).toEqual([]);
  });

  it('por días: hacer más veces lo mismo en uno no es más', () => {
    expect(loQueCrece(hechos('habitos', 0, 0, 0, 8), HOY)).toEqual([]);
  });

  it('ni las respondidas ni las tareas, y tres como mucho', () => {
    const deSobra = (que: CosaHecha) => hechos(que, 0, 1, 2, 8);
    expect(loQueCrece([...deSobra('oraciones'), ...deSobra('tareas')], HOY)).toEqual([]);
    const cuatro = (['capitulos', 'habitos', 'encuentros', 'diario'] as const).flatMap(deSobra);
    expect(loQueCrece(cuatro, HOY).map(({ que }) => que)).toEqual([
      'lectura',
      'habitos',
      'personas',
    ]);
  });
});

describe('el siguiente paso', () => {
  const RUT: NonNullable<LoQueSeSabe['lectura']> = {
    clave: 'inscripcion:2',
    va: {
      pasaje: { libro: 'RUT', capitulo: 2, versiculoInicio: null, versiculoFin: null },
      aMedias: false,
      acabada: false,
      minutos: 4,
    },
  };
  const ROSA: EnInicio = { persona: persona('Rosa'), dice: { que: 'escribirle' } };
  const NADA: LoQueSeSabe = { metas: [], lectura: null, personas: [] };
  const casi = contada({ id: 'casi', cuanto: 3, marcas: marcasDe(hace(1), hace(2)) });
  const porEmpezar = contada({ id: 'nueva' });

  it('es uno, y el que está más a mano', () => {
    const todo = { metas: [porEmpezar, casi], lectura: RUT, personas: [ROSA] };
    expect(siguientePaso(todo)).toEqual({ que: 'unoMas', contada: casi });
    expect(siguientePaso({ ...todo, metas: [porEmpezar] })).toEqual({ que: 'lectura', ...RUT });
    expect(siguientePaso({ ...todo, metas: [porEmpezar], lectura: null })).toEqual({
      que: 'persona',
      quien: ROSA,
    });
    expect(siguientePaso({ ...NADA, metas: [porEmpezar] })).toEqual({
      que: 'empezar',
      contada: porEmpezar,
    });
  });

  it('de un plan guiado, su día', () => {
    const lectura = {
      clave: 'g:3',
      dia: { numero: 3, titulo: 'Aprender a agradecer', minutos: 10 },
    };
    expect(siguientePaso({ ...NADA, lectura })).toEqual({ que: 'dia', ...lectura });
  });

  it('sin metas se invita a poner una; si no se han podido leer, no se dice que no las hay', () => {
    expect(siguientePaso(NADA)).toEqual({ que: 'ponerMeta' });
    expect(siguientePaso({ ...NADA, metas: null })).toEqual({ que: 'elegir' });
  });

  it('si hoy ya está puesto, uno más hoy no la hace llegar', () => {
    const deHoy = contada({ cuanto: 3, marcas: marcasDe(HOY, hace(1)) });
    expect(siguientePaso({ ...NADA, metas: [deHoy] })).toEqual({ que: 'elegir' });
  });

  it('ni la que ya llegó, ni la que pasó su día, ni la que perdió lo suyo', () => {
    const llego = contada({ cuanto: 1, marcas: marcasDe(HOY) });
    const paso = contada({
      ventana: 'total',
      cuanto: 2,
      marcas: marcasDe(hace(3)),
      hasta: hace(1),
    });
    const sinLoSuyo = contada({ clase: 'habito', de: { tipo: 'habits', id: 'ya-no' } });
    expect([paso.pasoSuDia, sinLoSuyo.sinOrigen]).toEqual([true, true]);
    expect(siguientePaso({ ...NADA, metas: [llego, paso, sinLoSuyo] })).toEqual({ que: 'elegir' });
  });
});
