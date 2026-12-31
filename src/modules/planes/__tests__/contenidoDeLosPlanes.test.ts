// Los planes que lleva la aplicación, mirados uno a uno contra lo que tienen que cumplir.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { ideaDeHabito } from '@modules/habitos/models/ideas';
import en from '@shared/i18n/locales/en.json';
import es from '@shared/i18n/locales/es.json';

import { DIAS_DE } from '../contenido/dias';
import { FICHAS_ESCRITAS } from '../contenido/fichas';
import * as guia from '../models/guia';
import { habitoQueSigue } from '../models/habitoQueSigue';
import * as reglas from './reglasDelContenido';

const BIBLIA = reglas.bibliaDe(
  readFileSync(join(__dirname, '../../../../supabase/biblia/rv1909.csv'), 'utf8'),
);
const PLANES: readonly reglas.UnPlan[] = FICHAS_ESCRITAS.map((ficha) => ({
  ...ficha,
  dias: DIAS_DE.get(ficha.numero)?.() ?? [],
}));
const plan = (numero: number): reglas.UnPlan => {
  const este = PLANES.find((uno) => uno.numero === numero);
  if (este === undefined) throw new Error(`No hay plan ${numero}`);
  return este;
};

/** Lo que se lee cada día, sin los versículos: corregir uno no le mueve el día a nadie. */
const ORDEN: Readonly<Record<number, string>> = {
  1: 'PSA 55, 1KI 19, MRK 14, 2CO 7, MAT 6, PHP 4, PSA 131',
  2: 'LUK 15, LUK 15, MAT 18, GEN 45, 1SA 24, LUK 23, ROM 12',
  3: 'GEN 2, SNG 2, 1CO 13, JHN 2, ACT 18, EPH 4, ECC 4',
  4: 'GEN 33, EXO 2, RUT 1, GEN 21, LUK 2, 2TI 1, JHN 19',
  5: 'JHN 13, MRK 2, 1KI 17, LUK 10, ACT 9, MAT 25, LUK 10',
  6: 'JHN 1, JHN 4, MRK 5, ACT 8, ACT 17, 1PE 3, MAT 28',
  7: 'EXO 3, JOS 1, JDG 4, JDG 6, EST 4, NEH 2, JHN 21',
  8: '1SA 3, 2KI 5, 1SA 17, JER 1, DAN 1, JHN 6, 1TI 4',
  9: '1KI 3, 1KI 3, JOB 28, ECC 3, MAT 7, ECC 9, JAS 1',
  10: 'GEN 12, MRK 9, MAT 14, LUK 7, HAB 1, JHN 20, HEB 11',
  11: 'LAM 3, ISA 40, JER 29, EZK 37, LUK 24, ROM 8, REV 21',
  12: 'GEN 1, GEN 15, EXO 14, RUT 2, PSA 23, JON 1, LUK 1, MAT 5, JHN 9, LUK 15, JHN 19, JHN 20, ACT 9, PHM 1',
  13: 'MRK 1, MRK 2, MRK 3, MRK 4, MRK 5, MRK 6, MRK 7, MRK 8, MRK 9, MRK 10, MRK 11, MRK 12, MRK 13, MRK 14, MRK 15, MRK 16',
  14: 'PSA 1, PSA 8, PSA 3, PSA 4, PSA 13, PSA 19, PSA 22, PSA 23, PSA 27, PSA 30, PSA 32, PSA 34, PSA 42, PSA 46, PSA 51, PSA 62, PSA 63, PSA 67, PSA 71, PSA 73, PSA 84, PSA 90, PSA 96, PSA 103, PSA 104, PSA 121, PSA 126, PSA 130, PSA 139, PSA 150',
  15: 'PRO 1, PRO 2, PRO 3, PRO 4, PRO 5, PRO 6, PRO 7, PRO 8, PRO 9, PRO 10, PRO 11, PRO 12, PRO 13, PRO 14, PRO 15, PRO 16, PRO 17, PRO 18, PRO 19, PRO 20, PRO 21, PRO 22, PRO 23, PRO 24, PRO 25, PRO 26, PRO 27, PRO 28, PRO 29, PRO 30, PRO 31',
  16: 'LUK 19, MAT 21, MRK 12, MRK 14, LUK 22, MAT 27, LUK 23, LUK 24',
  17: 'ISA 9, GEN 18, RUT 4, 1SA 16, 2SA 7, ISA 11, ISA 40, ISA 52, PSA 85, MIC 5, MAT 1, LUK 1, LUK 1, LUK 1, LUK 1, LUK 1, LUK 1, MAT 1, LUK 2, LUK 2, LUK 2, LUK 2, MAT 2, JHN 1',
  18: 'JHN 10, EXO 18, NUM 11, MRK 10, 1KI 12, NEH 5, MRK 6, 2SA 12, 1TH 2, 1SA 30, ACT 6, JHN 21, JHN 3, ACT 20',
};

describe('quien ya está leyendo un plan no nota nada', () => {
  const lecturas = ({ dias }: reglas.UnPlan) =>
    dias.map(({ leer }) => (leer[0] ?? '').split(':')[0]).join(', ');

  it('los que ya se publicaron conservan su número, y cada día, su lectura', () => {
    // Si falla, deshaz el cambio: hay gente que va por ese día.
    const deAntes = Object.keys(ORDEN).map((numero) => [numero, lecturas(plan(Number(numero)))]);
    expect(Object.fromEntries(deAntes)).toEqual(ORDEN);
  });

  it('los números van seguidos, y cada ficha dice los días que tiene', () => {
    expect(PLANES.map(({ numero }) => numero)).toEqual(PLANES.map((_, i) => i + 1));
    expect(FICHAS_ESCRITAS.map(({ dias }) => dias)).toEqual(PLANES.map(({ dias }) => dias.length));
    // Un archivo que nadie abre es un plan que no sale.
    expect(readdirSync(join(__dirname, '../contenido/dias'))).toHaveLength(PLANES.length);
  });
});

it('lo que se comprueba es lo que la aplicación conoce', () => {
  expect(reglas.COLECCIONES).toEqual([...guia.COLECCIONES]);
  expect(reglas.NIVELES).toEqual([...guia.NIVELES]);
  expect(reglas.MINUTOS).toEqual([...guia.MINUTOS]);
  expect(reglas.PARA).toEqual([...guia.PARA_QUIEN]);
  expect(reglas.SITIOS).toEqual([...guia.SITIOS_DE_LA_ACCION]);
  expect(reglas.CUIDADOS).toEqual([...guia.CUIDADOS_DEL_DIA]);
  expect(reglas.semanasDe(24)).toBe(guia.cuantasSemanas(24));
  expect(BIBLIA.size).toBe(1189);
});

it.each(PLANES.map((uno) => [uno.clave, uno] as const))('«%s» se puede publicar', (_, este) => {
  expect(reglas.loQueFalla(BIBLIA, este)).toEqual([]);
});

it('la aplicación sabe cómo se llama cada libro en los dos idiomas', () => {
  const libros = new Set(
    PLANES.flatMap(({ dias }) =>
      dias.flatMap(({ leer, corto, hondo = [] }) =>
        [...leer, corto, ...hondo].map((cita) => cita.slice(0, 3)),
      ),
    ),
  );
  for (const libro of libros) {
    expect(es.biblia.libros).toHaveProperty(libro);
    expect(en.biblia.libros).toHaveProperty(libro);
  }
});

describe('lo que se pidió', () => {
  const hay = (vale: (uno: reglas.UnPlan) => boolean) => PLANES.filter(vale).length;

  it('hay de cada nivel, de cada duración y para cada quien', () => {
    for (const nivel of guia.NIVELES) expect(hay((uno) => uno.nivel === nivel)).toBeGreaterThan(1);
    for (const minutos of guia.MINUTOS) {
      expect(hay((uno) => uno.minutos === minutos)).toBeGreaterThan(3);
    }
    for (const coleccion of guia.COLECCIONES) {
      expect(hay((uno) => uno.coleccion === coleccion)).toBeGreaterThan(1);
    }
    for (const quien of guia.PARA_QUIEN) {
      expect(hay((uno) => uno.para.includes(quien))).toBeGreaterThan(0);
    }
  });

  it('el de la vida de oración empieza por los siete días que se pidieron', () => {
    const { dias } = plan(19);
    expect(dias).toHaveLength(21);
    expect(dias.slice(0, 7).map((dia) => dia.es.titulo)).toEqual([
      '¿Qué significa orar?',
      'La oración de Jesús',
      'Aprender a agradecer',
      'La oración y el perdón',
      'Interceder por otros',
      'Aprender a escuchar',
      'Evaluar mi semana',
    ]);
    expect(dias[6]?.tipo).toBe('repaso');
  });

  it('al terminar cualquiera hay un hábito que lo continúa, y existe', () => {
    for (const { numero } of PLANES) {
      const idea = ideaDeHabito(habitoQueSigue(numero));
      expect(idea).toBeDefined();
      for (const { habitos } of [es, en]) expect(habitos.ideas).toHaveProperty(idea?.clave ?? '');
    }
  });
});

describe('lo que puede tocar algo grave', () => {
  it('en ansiedad y en perdón, la ficha invita a contárselo a alguien', () => {
    for (const numero of [1, 2]) {
      expect(plan(numero).es.descripcion).toMatch(/de confianza o a un profesional/);
      expect(plan(numero).en.descripcion).toMatch(/trust or a professional/);
    }
    // Y perdonar no es quedarse donde a uno le hacen daño.
    expect(plan(2).es.descripcion).toMatch(/ni volver a donde te hacen daño/);
    expect(plan(2).en.descripcion).toMatch(/isn’t going back to where you get hurt/);
  });

  // Alguien que no quiere seguir viviendo, en la propia Biblia: quien lo lea puede estar igual.
  const DESEO_DE_MORIR: Readonly<Record<string, readonly number[]>> = {
    '1KI 19': [4],
    'JON 4': [3, 8, 9],
    'NUM 11': [15],
    'JOB 3': [3, 11, 20, 21],
    'JOB 7': [15, 16],
    'JER 20': [14, 17, 18],
    '2CO 1': [8],
  };
  it('donde alguien de la Biblia pide morir, la ayuda está a la vista', () => {
    const loDice = (cita: string): boolean => {
      const pasaje = reglas.pasajeDe(BIBLIA, cita);
      return (
        pasaje !== null &&
        (DESEO_DE_MORIR[pasaje.capitulo] ?? []).some((v) => v >= pasaje.desde && v <= pasaje.hasta)
      );
    };
    const sin = PLANES.flatMap(({ numero, dias }) =>
      dias.flatMap(({ leer, hondo = [], cuidado }, i) =>
        cuidado === undefined && [...leer, ...hondo].some(loDice)
          ? [`plan ${numero}, día ${i + 1}`]
          : [],
      ),
    );
    expect(sin).toEqual([]);
  });
});
