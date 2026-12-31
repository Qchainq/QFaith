// Qué se ofrece organizar, cuándo, y cuándo se calla.
import {
  HORARIO_SUPUESTO,
  type ContenidoDiaPreparado,
  type ContenidoSemana,
} from '../../models/organizacion';
import { loQueToca, type ParaSaberQueToca } from '../../use-cases/organizar/loQueToca';

const DOMINGO = '2027-01-03';
const LUNES = '2027-01-04';
const MARTES = '2027-01-05';
const MIERCOLES = '2027-01-06';

const semana = (
  lunes: string,
  mas: Partial<ContenidoSemana & { actualizadoEn: string }> = {},
): [string, ContenidoSemana] => [
  lunes,
  { clase: 'semana', lunes, preparadaEl: null, apuntes: [], ...mas },
];
const dia = (
  cual: string,
  mas: Partial<ContenidoDiaPreparado>,
): [string, ContenidoDiaPreparado] => [
  cual,
  { clase: 'dia', dia: cual, importantes: [], preparado: false, repasado: false, ...mas },
];
const toca = (hoy: string, hora: number, mas: Partial<ParaSaberQueToca> = {}) =>
  loQueToca({
    horario: HORARIO_SUPUESTO,
    semanas: new Map(),
    dias: new Map(),
    cuando: { hoy, ahora: hora * 60 },
    deAntes: 0,
    ...mas,
  });

it('el domingo, la que empieza; el lunes, la misma; el martes ya no', () => {
  expect(toca(DOMINGO, 10)).toEqual({ que: 'semana', lunes: LUNES });
  expect(toca(LUNES, 10)).toEqual({ que: 'semana', lunes: LUNES });
  expect(toca(MARTES, 10)).toBeNull();
});

it('preparada, o dejada, no se ofrece otra vez', () => {
  expect(toca(DOMINGO, 10, { semanas: new Map([semana(LUNES)]) })).toBeNull();
  // La de la semana anterior no cuenta.
  expect(toca(DOMINGO, 10, { semanas: new Map([semana('2026-12-28')]) })).not.toBeNull();
});

it('quien la prepara los jueves no tiene otra el viernes', () => {
  const horario = { ...HORARIO_SUPUESTO, semanaEl: 4 };
  expect(toca('2027-01-07', 10, { horario })).toEqual({ que: 'semana', lunes: LUNES });
  const semanas = new Map([semana(LUNES)]);
  expect(toca('2027-01-08', 10, { horario, semanas })).toBeNull();
});

it('al acabar el día, mañana; si ya está, nada', () => {
  expect(toca(MARTES, 18)).toBeNull();
  expect(toca(MARTES, 19)).toEqual({ que: 'manana', dia: MIERCOLES });
  const horario = { ...HORARIO_SUPUESTO, avisoDeManana: '21:30' };
  expect(toca(MARTES, 21, { horario })).toBeNull();
  expect(toca(MARTES, 22, { horario })).not.toBeNull();
  expect(toca(MARTES, 20, { dias: new Map([dia(MIERCOLES, { preparado: true })]) })).toBeNull();
});

it('lo de antes, si se ha juntado, y no más de una vez a la semana', () => {
  expect(toca(MARTES, 10, { deAntes: 2 })).toBeNull();
  expect(toca(MARTES, 10, { deAntes: 3 })).toEqual({ que: 'repasar', cuantas: 3 });
  const repasado = (cual: string) => ({
    deAntes: 9,
    dias: new Map([dia(cual, { repasado: true })]),
  });
  expect(toca(MARTES, 10, repasado('2026-12-30'))).toBeNull();
  expect(toca(MARTES, 10, repasado('2026-12-29'))).toEqual({ que: 'repasar', cuantas: 9 });
});

it('una sola cosa cada vez: primero la semana', () => {
  expect(toca(DOMINGO, 20, { deAntes: 9 })).toMatchObject({ que: 'semana' });
  expect(toca(MARTES, 20, { deAntes: 9 })).toMatchObject({ que: 'manana' });
});

describe('lo que se deja no trae otra cosa detrás', () => {
  it('ni mañana, al dejar o acabar la semana esa misma noche', () => {
    const ayer = semana(LUNES, { actualizadoEn: '2027-01-02T15:00:00.000Z' });
    const recien = semana(LUNES, { actualizadoEn: '2027-01-03T17:00:00.000Z' });
    const preparada = semana(LUNES, { preparadaEl: DOMINGO });
    expect(toca(DOMINGO, 20, { semanas: new Map([recien]) })).toBeNull();
    expect(toca(DOMINGO, 20, { semanas: new Map([preparada]) })).toBeNull();
    expect(toca(DOMINGO, 20, { semanas: new Map([ayer]) })).toMatchObject({ que: 'manana' });
  });

  it('ni repasar, al dejar mañana o la semana', () => {
    const dejado = new Map([dia(MIERCOLES, { preparado: true })]);
    expect(toca(MARTES, 20, { deAntes: 9, dias: dejado })).toBeNull();
    expect(toca(LUNES, 10, { deAntes: 9, semanas: new Map([semana(LUNES)]) })).toBeNull();
  });

  it('ni repasar, el día que se ha preparado: ahí ya se vio lo que quedó', () => {
    const deHoy = dia(MARTES, { preparado: true, importantes: ['tarea:a'] });
    expect(toca(MARTES, 10, { deAntes: 9, dias: new Map([deHoy]) })).toBeNull();
  });
});

describe('preparar el día, sin cansar', () => {
  const dejados = (...cuales: readonly string[]) =>
    new Map(cuales.map((cual) => dia(cual, { preparado: true })));
  const VIERNES = '2027-01-08';

  it('dejado tres noches seguidas, solo una vez a la semana', () => {
    expect(toca('2027-01-07', 20, { dias: dejados(MARTES, MIERCOLES) })).not.toBeNull();
    const tres = dejados(MARTES, MIERCOLES, '2027-01-07');
    expect(toca('2027-01-07', 20, { dias: tres })).toBeNull();
    expect(toca('2027-01-12', 20, { dias: tres })).toBeNull();
    expect(toca('2027-01-13', 20, { dias: tres })).toEqual({ que: 'manana', dia: '2027-01-14' });
  });

  it('quien elige lo que le importa lo sigue teniendo cada noche', () => {
    const uno = new Map([
      ...dejados(MARTES, '2027-01-07'),
      dia(MIERCOLES, { preparado: true, importantes: ['tarea:t1:2027-01-06'] }),
    ]);
    expect(toca('2027-01-07', 20, { dias: uno })).toEqual({ que: 'manana', dia: VIERNES });
  });

  it('a quien pidió que se lo recordaran, siempre', () => {
    const horario = { ...HORARIO_SUPUESTO, avisoDeManana: '20:00', descanso: 5 };
    const tres = dejados(MARTES, MIERCOLES, '2027-01-07');
    expect(toca('2027-01-07', 20, { horario, dias: tres })).toEqual({
      que: 'manana',
      dia: VIERNES,
    });
  });

  it('el día de descanso no se prepara, ni en él se saca lo pendiente', () => {
    const horario = { ...HORARIO_SUPUESTO, descanso: 3 };
    expect(toca(MARTES, 20, { horario })).toBeNull();
    expect(toca(MIERCOLES, 10, { horario, deAntes: 9 })).toBeNull();
    expect(toca(MIERCOLES, 20, { horario })).toMatchObject({ que: 'manana' });
  });

  it('por la mañana, hoy: solo a quien lo usa y anoche no se puso', () => {
    const loUsa = new Map([
      dia('2027-01-01', { preparado: true, importantes: ['tarea:t1:2027-01-01'] }),
    ]);
    expect(toca(MARTES, 7)).toBeNull();
    expect(toca(MARTES, 7, { dias: loUsa })).toEqual({
      que: 'manana',
      dia: MARTES,
      esHoy: true,
    });
    // De madrugada se duerme, y a mediodía ya se está en ello.
    expect(toca(MARTES, 2, { dias: loUsa })).toBeNull();
    expect(toca(MARTES, 11, { dias: loUsa })).toBeNull();
    const yaEsta = new Map([...loUsa, dia(MARTES, { preparado: true })]);
    expect(toca(MARTES, 7, { dias: yaEsta })).toBeNull();
  });
});
