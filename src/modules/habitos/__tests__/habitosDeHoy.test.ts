// Qué hábitos tocan hoy. El 27 de diciembre de 2026 es domingo.
import type { Habito } from '../models/habito';
import { habitosDeHoy } from '../use-cases/habitosDeHoy';

const habito = (cambios: Partial<Habito> = {}): Habito => ({
  id: 'h',
  titulo: 'Leer',
  descripcion: '',
  categoria: null,
  frecuencia: 'daily',
  configuracion: { dias: [] },
  fechaInicio: '2026-12-01',
  fechaFin: null,
  recordatorioActivo: false,
  horaRecordatorio: null,
  activo: true,
  creadoEn: '2026-12-01T10:00:00.000Z',
  actualizadoEn: '2026-12-01T10:00:00.000Z',
  ...cambios,
});

const toca = (cambios: Partial<Habito>, hoy = '2026-12-27'): boolean =>
  habitosDeHoy([habito(cambios)], hoy).length === 1;

it('uno diario toca siempre; uno en pausa, nunca', () => {
  expect(toca({})).toBe(true);
  expect(toca({ activo: false })).toBe(false);
});

it('ni antes de empezar ni después de acabar, y los dos días de los extremos sí', () => {
  expect(toca({ fechaInicio: '2026-12-28' })).toBe(false);
  expect(toca({ fechaInicio: '2026-12-27' })).toBe(true);
  expect(toca({ fechaFin: '2026-12-26' })).toBe(false);
  expect(toca({ fechaFin: '2026-12-27' })).toBe(true);
});

it('uno semanal toca el día de la semana en que se empezó, también en domingo', () => {
  expect(toca({ frecuencia: 'weekly', fechaInicio: '2026-12-06' })).toBe(true);
  expect(toca({ frecuencia: 'weekly', fechaInicio: '2026-12-07' })).toBe(false);
  expect(toca({ frecuencia: 'weekly', fechaInicio: '2026-12-07' }, '2026-12-28')).toBe(true);
});

it('uno mensual, el mismo día del mes', () => {
  expect(toca({ frecuencia: 'monthly', fechaInicio: '2026-11-27' })).toBe(true);
  expect(toca({ frecuencia: 'monthly', fechaInicio: '2026-11-26' })).toBe(false);
});
