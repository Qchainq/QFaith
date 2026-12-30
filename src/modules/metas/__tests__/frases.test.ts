// Cómo se dice cada meta, en los dos idiomas.
import i18next from 'i18next';

import en from '@shared/i18n/locales/en.json';
import es from '@shared/i18n/locales/es.json';

import {
  CLASES_DE_META,
  DE_QUE_ES,
  formularioDe,
  VENTANAS_DE,
  type ContenidoMeta,
  type Meta,
} from '../models/meta';
import { contarMeta, type LoQueHayHecho } from '../use-cases/avance';
import { fraseEnBreve, fraseEntera, frasesDeMeta, nombreDeMeta } from '../use-cases/frases';
import { HOY, loQueHay, marcasDe, metaDePrueba } from './metaDePrueba';

const traductor = i18next.createInstance();
beforeAll(async () => {
  await traductor.init({
    lng: 'es',
    resources: { es: { translation: es }, en: { translation: en } },
    interpolation: { escapeValue: false },
  });
});
const t = (idioma: string) => traductor.getFixedT(idioma);

const entera = (cambio: Partial<ContenidoMeta>, idioma = 'es') =>
  fraseEntera(t(idioma), idioma, metaDePrueba({ titulo: '', ...cambio }));
const frases = (cambio: Partial<Meta>, hay: Partial<LoQueHayHecho> = {}, idioma = 'es') =>
  frasesDeMeta(t(idioma), idioma, contarMeta(metaDePrueba(cambio), loQueHay(hay)));

describe('la meta entera', () => {
  it.each<[Partial<ContenidoMeta>, string, string]>([
    [
      { clase: 'leer', cuanto: 4 },
      'Leer la Biblia 4 días por semana',
      'Read the Bible 4 days a week',
    ],
    [
      { clase: 'personas', cuanto: 1 },
      'Acompañar a alguien 1 vez por semana',
      'Walk alongside someone 1 time a week',
    ],
    [
      { clase: 'diario', ventana: 'mes', cuanto: 8 },
      'Escribir en el diario 8 días al mes',
      'Write in your journal 8 days a month',
    ],
    [
      { clase: 'habito', titulo: 'Orar temprano', cuanto: 5 },
      'Orar temprano, 5 días por semana',
      'Orar temprano, 5 days a week',
    ],
    [
      { clase: 'plan', titulo: 'Los salmos', ventana: 'total', cuanto: 21 },
      'Terminar «Los salmos»',
      'Finish “Los salmos”',
    ],
    [
      { clase: 'predicacion', titulo: 'El buen pastor', ventana: 'total' },
      'Preparar «El buen pastor»',
      'Prepare “El buen pastor”',
    ],
    [
      { titulo: 'Visitar', ventana: 'total', cuanto: 10, hasta: '2026-12-31' },
      'Visitar, 10 veces, para el 31 de diciembre de 2026',
      'Visitar, 10 times, by December 31, 2026',
    ],
  ])('%o', (meta, enEspanol, enIngles) => {
    expect([entera(meta), entera(meta, 'en')]).toEqual([enEspanol, enIngles]);
  });

  it('a medio elegir no dice nada a medias', () => {
    expect(fraseEntera(t('es'), 'es', formularioDe())).toBe('');
    expect(entera({ clase: 'plan', ventana: 'total' })).toBe('Terminar un plan de lectura');
    expect(nombreDeMeta(t('es'), { clase: 'leer', titulo: '' })).toBe('Leer la Biblia');
  });
});

describe('cuánto lleva', () => {
  const con = (cuantas: number, cambio: Partial<Meta> = {}, idioma = 'es') =>
    frases({ cuanto: 4, marcas: marcasDe(...DIAS.slice(0, cuantas)), ...cambio }, {}, idioma)
      .avance;
  const DIAS = [HOY, '2026-08-14', '2026-08-13', '2026-08-12', '2026-08-11'];

  it('sin empezar, invita: nunca un «0 de 4», ni repite cuánto quiere', () => {
    expect(con(0)).toBe('Cuando quieras empezar');
    expect(con(0, { ventana: 'mes', cuanto: 12 })).toBe('Cuando quieras empezar');
    expect(con(0, {}, 'en')).toBe('Whenever you want to start');
  });

  it('la que ya tuvo algo se sigue, y no se empieza', () => {
    const hace = { marcas: marcasDe('2026-08-03') };
    expect(con(0, hace)).toBe('Cuando quieras seguir');
    expect(con(0, hace, 'en')).toBe('Whenever you want to pick it up again');
  });

  it('a medias, ya está y de más', () => {
    expect([con(1), con(2), con(4), con(5)]).toEqual([
      '1 de 4 días',
      '2 de 4 días',
      'Ya está: 4 de 4 días',
      '5 días; querías 4',
    ]);
    expect(con(1, { cuanto: 1 })).toBe('Ya está: 1 de 1 día');
    expect([con(2, {}, 'en'), con(4, {}, 'en'), con(5, {}, 'en')]).toEqual([
      '2 of 4 days',
      'There it is: 4 of 4 days',
      '5 days; you wanted 4',
    ]);
  });
});

it('ninguna combinación se queda sin su texto, en ninguno de los dos idiomas', () => {
  const sinTexto = /metas\.|\{\{|undefined/;
  for (const idioma of ['es', 'en']) {
    for (const clase of CLASES_DE_META) {
      for (const ventana of VENTANAS_DE[clase]) {
        for (const cuantas of [0, 1, 2, 3]) {
          const tipo = DE_QUE_ES[clase];
          const hay = {
            hechos: DE_TRES_DIAS.slice(0, cuantas).flatMap((dia) =>
              (['lecturas', 'habitos', 'diario'] as const).map((que) => ({
                que,
                dia,
                cuando: `${dia}T10:00:00.000Z`,
                de: { tipo: 'habits' as const, id: 'x' },
              })),
            ),
            planes: [{ id: 'x', nombre: 'Uno', leidas: cuantas, lecturas: 3, terminadoEn: null }],
            predicaciones: [
              {
                id: 'x',
                titulo: 'Una',
                fecha: HOY,
                pasos: [0, 1, 2].map((i) => ({ hecho: i < cuantas })),
              },
            ],
          };
          const dichas = frases(
            {
              clase,
              ventana,
              cuanto: 2,
              de: tipo === undefined ? null : { tipo, id: 'x' },
              marcas: marcasDe(...DE_TRES_DIAS.slice(0, cuantas)),
            },
            hay,
            idioma,
          );
          for (const frase of Object.values(dichas)) expect(frase ?? '').not.toMatch(sinTexto);
          expect(dichas.avance ?? '').not.toMatch(/^0/);
        }
      }
    }
  }
});
const DE_TRES_DIAS = [HOY, '2026-08-14', '2026-08-13'];

describe('para cuándo', () => {
  const cuando = (cambio: Partial<Meta>) => frases(cambio).cuando;

  it('la semana, el mes, su día o nada', () => {
    expect(cuando({})).toBe('En los últimos 7 días');
    expect(cuando({ ventana: 'mes' })).toBe('En los últimos 30 días');
    expect(cuando({ ventana: 'total' })).toBeNull();
    expect(cuando({ ventana: 'total', hasta: HOY })).toBe('Para el 15 de agosto de 2026');
    // Sin decir que no llegó.
    expect(cuando({ ventana: 'total', hasta: '2026-08-01' })).toBe(
      'Era para el 1 de agosto de 2026',
    );
  });

  it('en pausa, desde cuándo; cumplida, qué día', () => {
    expect(cuando({ pausada: '2026-08-10' })).toBe('En pausa desde el 10 de agosto de 2026');
    expect(cuando({ pausada: '2026-08-10', cumplida: '2026-08-12' })).toBe(
      'Cumplida el 12 de agosto de 2026',
    );
  });
});

it('para el lector de pantalla, todo seguido y una sola vez', () => {
  const { paraOir, aviso } = frases({
    clase: 'habito',
    titulo: 'Orar',
    de: { tipo: 'habits', id: 'h1' },
    cuanto: 2,
  });
  expect(aviso).toBe(es.metas.sinOrigen.habito);
  expect(paraOir).toBe(
    'Orar, 2 días por semana. Ese hábito ya no está entre los tuyos, o no se puede abrir en este teléfono',
  );
  expect(frases({ ventana: 'total', marcas: marcasDe(HOY) }).paraOir).toBe(
    'Caminar, 3 veces. 1 de 3 veces',
  );
});

describe('en breve, debajo del anillo', () => {
  it.each<[string, Partial<Meta>, string, string]>([
    ['lo que lleva', { marcas: marcasDe(HOY) }, '1 de 3', '1 of 3'],
    ['al llegar', { cuanto: 1, marcas: marcasDe(HOY) }, 'Ya está', 'You’re there'],
    ['cumplida', { cumplida: HOY }, 'Ya está', 'You’re there'],
    // Sin empezar no hay ningún cero: se dice cuánto se quiere.
    ['sin empezar, en días', {}, '3 por semana', '3 a week'],
    ['sin empezar, al mes', { ventana: 'mes', cuanto: 8 }, '8 al mes', '8 a month'],
    ['sin empezar, en total', { ventana: 'total', cuanto: 12 }, '12 veces', '12 times'],
  ])('%s', (_caso, cambio, enEspanol, enIngles) => {
    const contada = contarMeta(metaDePrueba(cambio), loQueHay());
    expect(fraseEnBreve(t('es'), contada)).toBe(enEspanol);
    expect(fraseEnBreve(t('en'), contada)).toBe(enIngles);
  });

  it('una predicación sin pasos está por preparar, y no a cero de cero', () => {
    const contada = contarMeta(
      metaDePrueba({
        clase: 'predicacion',
        ventana: 'total',
        de: { tipo: 'teachings', id: 'p1' },
      }),
      loQueHay(),
    );
    expect(fraseEnBreve(t('es'), { ...contada, avance: { ...contada.avance, cuanto: 0 } })).toBe(
      'Por preparar',
    );
  });
});

describe('cuánto lleva, si no se cuenta como las demás', () => {
  it('en un plan sí se dice cuántas son: su frase no lo lleva', () => {
    const planes = [{ id: 'p1', nombre: 'Los salmos', leidas: 0, lecturas: 7, terminadoEn: null }];
    expect(
      frases({ clase: 'plan', de: { tipo: 'user_reading_plans', id: 'p1' } }, { planes }).avance,
    ).toBe('Siete lecturas, cuando quieras empezar');
  });

  it('la que se dio por cumplida sin contar nada está hecha, y no por empezar', () => {
    expect(frases({ cumplida: HOY }).avance).toBe('Ya está');
    expect(frases({ cumplida: HOY }).paraOir).not.toMatch(/empezar/);
  });

  it('la que se quedó sin su hábito no invita a empezar: se dice qué ha pasado', () => {
    const suyo = { clase: 'habito', de: { tipo: 'habits', id: 'h-borrado' } } as const;
    expect(frases(suyo).avance).toBeNull();
    expect(frases(suyo).paraOir).toMatch(/Ese hábito ya no está/);
    expect(frases(suyo).paraOir).not.toMatch(/empezar/);
    // Cumplida ya lo estaba, con hábito o sin él.
    expect(frases({ ...suyo, cumplida: HOY }).avance).toBe('Ya está');
    expect(frases({ ...suyo, cumplida: HOY }).aviso).toBeNull();
  });
});
