import { predicacion } from '@modules/predicaciones/__tests__/predicacionDePrueba';

import { proximaPredicacion } from '../use-cases/proximaPredicacion';

const HOY = '2026-12-30';
const el = (fecha: string | null, hora: string | null = '11:00') =>
  predicacion({ id: `${fecha}/${hora}`, fecha, hora });
const cual = (...todas: readonly ReturnType<typeof el>[]) =>
  proximaPredicacion(todas, HOY)?.id ?? null;

it('la primera de los siete días que vienen, también al cambiar de año', () => {
  expect(cual(el('2027-01-06'), el('2027-01-03', '18:00'), el('2027-01-03'))).toBe(
    '2027-01-03/11:00',
  );
  expect(cual(el('2027-01-06'))).toBe('2027-01-06/11:00');
});

it('sin hora también cuenta', () => {
  expect(cual(el('2026-12-31', null))).toBe('2026-12-31/null');
});

it('ni la de hoy, que ya está en su día, ni las pasadas, ni las lejanas, ni las que no tienen fecha', () => {
  expect(cual(el(HOY), el('2026-12-27'), el('2027-01-07'), el(null))).toBeNull();
  expect(cual()).toBeNull();
});
