// Los días que se proponen al cuidar de alguien y de lo que contó.
import { claveDeAcompanar } from '../models/claves';
import {
  aMediasDe,
  esDeUnaNota,
  hastaCuando,
  repasarMasAdelante,
  tocaRepasar,
} from '../use-cases/cuidar';

it('propone hasta cuándo, y también sin fecha', () => {
  expect(hastaCuando('2026-12-29')).toEqual([
    { cual: 'semana', dia: '2027-01-05' },
    { cual: 'dosSemanas', dia: '2027-01-12' },
    { cual: 'mes', dia: '2027-01-26' },
    { cual: 'sinFecha', dia: null },
  ]);
});

it('una nota se repasa a los tres meses, el mismo día de la semana', () => {
  expect(repasarMasAdelante('2026-12-29')).toBe('2027-03-30');
});

it.each([
  ['sin fecha, nunca', null, false],
  ['antes de su día, no', '2026-12-30', false],
  ['en su día', '2026-12-29', true],
  ['pasado su día, sigue pendiente', '2026-10-01', true],
])('%s', (_, repasar, toca) => {
  expect(tocaRepasar({ repasar }, '2026-12-29')).toBe(toca);
});

describe('lo que quedó a medias', () => {
  const de = (que: 'nota' | 'avance', persona: string, id: string | null) => ({
    clave: claveDeAcompanar({ que, de: persona, id }),
  });

  it('se reconoce lo de una nota, y nada más', () => {
    expect(esDeUnaNota(de('nota', 'marta', null).clave)).toBe(true);
    expect(esDeUnaNota(de('nota', 'marta', 'nota-1').clave)).toBe(true);
    expect(esDeUnaNota(de('avance', 'marta', null).clave)).toBe(false);
    expect(esDeUnaNota('nuevo')).toBe(false);
  });

  it('es de una persona, y no de las demás', () => {
    const pendientes = [
      de('nota', 'marta', 'nota-1'),
      de('nota', 'luis', null),
      de('avance', 'marta', null),
    ];
    expect(aMediasDe(pendientes, 'marta')).toEqual({ nueva: false, deCuales: new Set(['nota-1']) });
    expect(aMediasDe(pendientes, 'luis')).toEqual({ nueva: true, deCuales: new Set() });
  });
});
