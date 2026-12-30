// A dónde lleva «4 días de lectura».
import type { Hecho } from '@modules/progreso/models/progreso';

import { dondeSeLee } from '../use-cases/dondeSeLee';

const HOY = '2026-08-15';
const hecho = (que: Hecho['que'], dia: string): Hecho => ({
  que,
  dia,
  cuando: `${dia}T10:00:00.000Z`,
  de: null,
});

it('a los planes si se ha leído en uno estos siete días, y si no, a la Biblia', () => {
  expect(dondeSeLee([hecho('lecturas', '2026-08-09')], HOY)).toBe('planes');
  expect(dondeSeLee([hecho('lecturas', '2026-08-08'), hecho('habitos', HOY)], HOY)).toBe('biblia');
  expect(dondeSeLee([], HOY)).toBe('biblia');
});
