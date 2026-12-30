// Del formulario a lo que se guarda.
import { ErrorApp } from '@shared/errores/erroresApp';

import {
  alElegir,
  alElegirDeCual,
  esquemaContenidoMeta,
  formularioDe,
  LARGO_DEL_PORQUE,
  LARGO_DEL_TITULO,
  sinNadaPuesto,
  SUGERENCIAS,
  type ContenidoMeta,
  type FormularioMeta,
} from '../models/meta';
import { prepararMeta } from '../use-cases/prepararMeta';
import { contenidoDeMeta, HOY, marcasDe } from './metaDePrueba';

const preparar = (cambio: Partial<FormularioMeta>, antes: ContenidoMeta | null = null) =>
  prepararMeta(formularioDe({ clase: 'propia', titulo: 'Caminar', ...cambio }), antes, HOY);
const queDice = (hacer: () => unknown): string | null => {
  try {
    hacer();
    return null;
  } catch (error) {
    return error instanceof ErrorApp ? error.claveMensaje : String(error);
  }
};

describe('lo que se elige', () => {
  it('tocar solo una clase no es haber escrito nada; lo demás sí', () => {
    expect(sinNadaPuesto(formularioDe())).toBe(true);
    for (const una of SUGERENCIAS) expect(sinNadaPuesto(una)).toBe(true);
    const leer = alElegir(formularioDe(), { clase: 'leer' });
    expect(sinNadaPuesto({ ...leer, cuanto: 5 })).toBe(false);
    expect(sinNadaPuesto({ ...leer, porque: 'Por empezar el día' })).toBe(false);
  });

  it('cada sugerencia vale tal cual, sin tocar nada', () => {
    for (const una of SUGERENCIAS) {
      const contenido = prepararMeta(una, null, HOY);
      expect(contenido).toMatchObject({ clase: una.clase, cuanto: una.cuanto, empezada: HOY });
      expect(esquemaContenidoMeta.parse(contenido)).toEqual(contenido);
    }
  });

  it('al cambiar de clase se queda en una ventana que tenga, y suelta lo que era de la otra', () => {
    const propia = formularioDe({
      clase: 'propia',
      titulo: 'Caminar',
      cuanto: 40,
      ventana: 'total',
      hasta: '2026-12-31',
      porque: 'Por salud',
    });
    expect(alElegir(propia, { clase: 'leer' })).toEqual({
      clase: 'leer',
      titulo: '',
      de: null,
      cuanto: 4,
      ventana: 'semana',
      hasta: null,
      porque: 'Por salud',
    });
    expect(alElegir(propia, { ventana: 'mes' })).toMatchObject({
      titulo: 'Caminar',
      cuanto: 30,
      ventana: 'mes',
      hasta: null,
    });
    expect(alElegir(propia, { clase: 'propia' })).toEqual(propia);
    expect(alElegir(formularioDe(), { ventana: 'total' }).ventana).toBe('total');
  });

  it('de qué plan es, con lo que tiene; de un hábito, el número no se toca', () => {
    const plan = alElegirDeCual(formularioDe({ clase: 'plan', ventana: 'total' }), {
      id: 'i1',
      titulo: 'Los salmos',
      cuantos: 150,
    });
    expect(plan).toMatchObject({ de: { tipo: 'user_reading_plans', id: 'i1' }, cuanto: 150 });
    expect(
      alElegirDeCual(formularioDe({ clase: 'habito', cuanto: 5 }), { id: 'h1', titulo: 'Orar' }),
    ).toMatchObject({ de: { tipo: 'habits', id: 'h1' }, cuanto: 5, titulo: 'Orar' });
    // Las que no son de nada no tienen de cuál.
    const leer = formularioDe({ clase: 'leer' });
    expect(alElegirDeCual(leer, { id: 'h1', titulo: 'Orar' })).toBe(leer);
  });
});

describe('lo que se guarda', () => {
  it('sin espacios de más, y solo con lo que es de esa clase', () => {
    expect(preparar({ titulo: '  Caminar   un rato ', porque: ' Por salud ' })).toMatchObject({
      titulo: 'Caminar un rato',
      porque: 'Por salud',
      marcas: [],
      pausada: null,
      cumplida: null,
    });
    // Un nombre a medio escribir de antes de elegir otra clase no se cuela.
    expect(preparar({ clase: 'leer', titulo: 'Caminar' }).titulo).toBe('');
    // El día para el que es, solo si es en total.
    expect(preparar({ hasta: '2026-12-31' }).hasta).toBeNull();
    expect(preparar({ ventana: 'total', hasta: HOY }).hasta).toBe(HOY);
  });

  it('un nombre larguísimo de un hábito cabe, sin partir un emoji', () => {
    const { titulo } = preparar({
      clase: 'habito',
      titulo: `${'a'.repeat(LARGO_DEL_TITULO - 1)}🌱🌱`,
      de: { tipo: 'habits', id: 'h1' },
    });
    expect(titulo).toBe('a'.repeat(LARGO_DEL_TITULO - 1));
  });

  it('un plan sin lecturas todavía, o con muchísimas, se puede elegir igual', () => {
    const de = { tipo: 'user_reading_plans', id: 'i1' };
    const cuanto = (cuantos: number) =>
      preparar({ clase: 'plan', de, ventana: 'total', cuanto: cuantos }).cuanto;
    expect([cuanto(0), cuanto(21), cuanto(1189)]).toEqual([1, 21, 1000]);
  });

  it.each<[string, Partial<FormularioMeta>]>([
    ['sinClase', { clase: null }],
    ['sinNombre', { titulo: '   ' }],
    ['nombreLargo', { titulo: 'a'.repeat(LARGO_DEL_TITULO + 1) }],
    ['sinElegir', { clase: 'habito' }],
    ['sinElegir', { clase: 'plan', ventana: 'total', de: { tipo: 'habits', id: 'h1' } }],
    ['cuanto', { clase: 'leer', ventana: 'mes' }],
    ['cuanto', { ventana: 'total', cuanto: 0 }],
    ['cuanto', { ventana: 'total', cuanto: 1001 }],
    ['masQueDias', { cuanto: 8 }],
    ['masQueDias', { cuanto: 2.5 }],
    ['diaPasado', { ventana: 'total', hasta: '2026-08-14' }],
    ['porqueLargo', { porque: 'a'.repeat(LARGO_DEL_PORQUE + 1) }],
  ])('dice qué falta: %s', (cual, cambio) => {
    expect(queDice(() => preparar(cambio))).toBe(`metas.errores.${cual}`);
  });
});

describe('al cambiar una que ya está', () => {
  const antes = contenidoDeMeta({
    ventana: 'total',
    cuanto: 3,
    hasta: '2026-08-10',
    marcas: marcasDe('2026-08-02', '2026-08-05'),
    pausada: '2026-08-11',
  });

  it('lo apuntado, cuándo empezó y si está en pausa se quedan; la clase no se cambia', () => {
    expect(preparar({ ...antes, clase: 'leer', titulo: 'Andar' }, antes)).toEqual({
      ...antes,
      titulo: 'Andar',
    });
  });

  it('el día que ya tenía puede haber pasado; otro pasado, no', () => {
    expect(preparar(antes, antes).hasta).toBe('2026-08-10');
    expect(queDice(() => preparar({ ...antes, hasta: '2026-08-09' }, antes))).toBe(
      'metas.errores.diaPasado',
    );
  });

  it('pedir menos puede cumplirla, y pedir más la pone otra vez en marcha', () => {
    expect(preparar({ ...antes, cuanto: 2 }, antes).cumplida).toBe('2026-08-05');
    const cumplida = { ...antes, cuanto: 2, cumplida: '2026-08-05' };
    expect(preparar({ ...cumplida, cuanto: 5 }, cumplida).cumplida).toBeNull();
    // Corregir solo el nombre no la mueve de donde estaba.
    expect(preparar({ ...cumplida, titulo: 'Andar' }, cumplida).cumplida).toBe('2026-08-05');
  });
});

it('de lo guardado, lo que no se entiende no rompe nada; y sin saber cuánto, no se inventa', () => {
  const raro = { ...contenidoDeMeta(), clase: 'la que vendrá', porque: 3, de: 'x', pausada: 'hoy' };
  expect(esquemaContenidoMeta.parse(raro)).toMatchObject({
    clase: 'propia',
    porque: '',
    de: null,
    pausada: null,
    cuanto: 3,
  });
  expect(esquemaContenidoMeta.safeParse({ ...raro, cuanto: 'muchos' }).success).toBe(false);
  expect(esquemaContenidoMeta.safeParse({ ...raro, ventana: 'año' }).success).toBe(false);
});
