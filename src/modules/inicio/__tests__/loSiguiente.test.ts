// Lo próximo del día, y cómo se dice cuánto falta.
import type { Renglon } from '@modules/agenda/models/renglon';
import { inicializarI18n } from '@shared/i18n';

import { cuantoFalta, siguienteDe } from '../use-cases/loSiguiente';

const t = inicializarI18n().getFixedT('es');
const a = (hora: string): Date => new Date(`2026-12-29T${hora}:00`);
const renglon = (hora: string | null, cambios: Partial<Renglon> = {}): Renglon => ({
  de: 'cita',
  id: 'c1',
  dia: '2026-12-29',
  titulo: 'Café',
  hora,
  horaFin: null,
  lugar: '',
  hecho: null,
  tramo: null,
  deCadaDia: false,
  ...cambios,
});

const dicho = (hora: string, ahora: string): string | null => {
  const siguiente = siguienteDe([renglon(hora)], a(ahora));
  return siguiente === null ? null : cuantoFalta(t, siguiente);
};

it.each([
  ['10:30', '10:30', 'ahora'],
  ['10:30', '10:29', 'en 1 minuto'],
  ['10:30', '09:40', 'en 50 minutos'],
  ['10:30', '09:30', 'a las 10:30'],
  ['10:30', '10:31', null],
])('lo de las %s, siendo las %s: %s', (hora, ahora, esperado) => {
  expect(dicho(hora, ahora)).toBe(esperado);
});

it('no es lo siguiente ni lo que no tiene hora ni lo que ya está hecho', () => {
  const ahora = a('09:00');
  expect(siguienteDe([renglon(null)], ahora)).toBeNull();
  expect(siguienteDe([renglon('10:00', { de: 'habito', hecho: true })], ahora)).toBeNull();
  expect(siguienteDe([], ahora)).toBeNull();
});
