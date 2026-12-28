import { getCalendars } from 'expo-localization';

import {
  escrituraDelCalendario,
  esDia,
  inicioDeLaSemana,
  mesDe,
  moverDia,
  moverMes,
  primerDiaDe,
  semanasDe,
  ultimoDiaDe,
} from '../calendario';

jest.mock('expo-localization', () => ({ getCalendars: jest.fn(), getLocales: () => [] }));
const DOMINGO = 0;
const LUNES = 1;

it.each([
  ['2026-12-28', true],
  ['2024-02-29', true],
  // Tienen la forma, pero no existen.
  ['2026-02-29', false],
  ['2026-04-31', false],
  ['2026-13-01', false],
  ['2026-00-10', false],
  // Lo que se quedó a medio escribir.
  ['2026-1-5', false],
  ['14 de marzo', false],
  ['2026-12-28T00:00:00Z', false],
  ['', false],
])('«%s» es un día: %s', (valor, esperado) => {
  expect(esDia(valor)).toBe(esperado);
});

it('pasa de mes cambiando de año cuando toca', () => {
  expect(mesDe('2026-12-28')).toEqual({ ano: 2026, mes: 12 });
  expect(moverDia('2026-12-31', 1)).toBe('2027-01-01');
  expect(moverDia('2028-03-01', -1)).toBe('2028-02-29');
  expect(moverMes({ ano: 2026, mes: 12 }, 1)).toEqual({ ano: 2027, mes: 1 });
  expect(moverMes({ ano: 2026, mes: 1 }, -1)).toEqual({ ano: 2025, mes: 12 });
});

it('sabe cuándo acaba cada mes', () => {
  expect(primerDiaDe({ ano: 2026, mes: 3 })).toBe('2026-03-01');
  expect(ultimoDiaDe({ ano: 2024, mes: 2 })).toBe('2024-02-29');
  expect(ultimoDiaDe({ ano: 2026, mes: 2 })).toBe('2026-02-28');
  expect(ultimoDiaDe({ ano: 2026, mes: 12 })).toBe('2026-12-31');
});

describe('las semanas de un mes', () => {
  const dias = (semanas: readonly (readonly (string | null)[])[]) =>
    semanas.flat().filter((dia) => dia !== null);

  it('cada día cae en su columna, empiece la semana por donde empiece', () => {
    // El 1 de diciembre de 2026 es martes.
    const deLunes = semanasDe({ ano: 2026, mes: 12 }, LUNES);
    expect(deLunes[0]?.slice(0, 3)).toEqual([null, '2026-12-01', '2026-12-02']);
    const deDomingo = semanasDe({ ano: 2026, mes: 12 }, DOMINGO);
    expect(deDomingo[0]?.slice(0, 3)).toEqual([null, null, '2026-12-01']);
  });

  it.each([
    [{ ano: 2026, mes: 2 }, 28],
    [{ ano: 2024, mes: 2 }, 29],
    // Empieza en domingo y ocupa seis filas.
    [{ ano: 2026, mes: 8 }, 31],
    [{ ano: 2026, mes: 11 }, 30],
  ])('están todos una vez, en seis filas de siete: %j', (mes, cuantos) => {
    const semanas = semanasDe(mes, LUNES);

    expect(semanas).toHaveLength(6);
    expect(semanas.every((semana) => semana.length === 7)).toBe(true);
    expect(dias(semanas)).toHaveLength(cuantos);
    expect(new Set(dias(semanas)).size).toBe(cuantos);
    expect(dias(semanas).at(-1)).toBe(ultimoDiaDe(mes));
  });
});

describe('por qué día empieza la semana', () => {
  const elTelefonoDice = (firstWeekday: number | null): void =>
    void jest.mocked(getCalendars).mockReturnValue([{ firstWeekday }] as never);

  it('por el que diga el teléfono, hable el idioma que hable', () => {
    elTelefonoDice(1);
    expect(inicioDeLaSemana('es')).toBe(0);
    elTelefonoDice(7);
    expect(inicioDeLaSemana('en')).toBe(6);
  });

  it('si no lo sabe, por el de costumbre en el idioma', () => {
    elTelefonoDice(null);
    expect(inicioDeLaSemana('es')).toBe(1);
    expect(inicioDeLaSemana('en')).toBe(0);
    jest.mocked(getCalendars).mockReturnValue([] as never);
    expect(inicioDeLaSemana('es')).toBe(1);
  });
});

describe('cómo se escribe', () => {
  it('en español', () => {
    const escribir = escrituraDelCalendario('es');

    expect(escribir.dia('2026-12-28')).toBe('Lunes, 28 de diciembre de 2026');
    expect(escribir.mes({ ano: 2026, mes: 1 })).toBe('Enero de 2026');
    expect(escribir.nombreDelMes(12)).toBe('Diciembre');
    expect(escribir.mesCorto(1)).toBe('Ene');
    expect(escribir.inicialesDeLaSemana(1)).toEqual(['L', 'M', 'X', 'J', 'V', 'S', 'D']);
    expect(escribir.inicialesDeLaSemana(6)[0]).toBe('S');
  });

  it('en inglés', () => {
    const escribir = escrituraDelCalendario('en');

    expect(escribir.dia('2026-12-28')).toBe('Monday, December 28, 2026');
    expect(escribir.mes({ ano: 2026, mes: 12 })).toBe('December 2026');
    expect(escribir.inicialesDeLaSemana(0)).toEqual(['S', 'M', 'T', 'W', 'T', 'F', 'S']);
  });
});
