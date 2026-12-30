// Qué hábitos tocan hoy. El 27 de diciembre de 2026 es domingo.
import type { Habito } from '../models/habito';
import { agruparHabitos, habitosDeHoy } from '../use-cases/habitosDeHoy';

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

it('se reparten en grupos, los de hoy delante, y no hay grupo sin ninguno', () => {
  const grupos = (...habitos: Habito[]) =>
    agruparHabitos(habitos, '2026-12-27').map(({ grupo, habitos: suyos }) => [
      grupo,
      suyos.map(({ id }) => id),
    ]);

  expect(
    grupos(
      habito({ id: 'pausado', activo: false }),
      habito({ id: 'acabado', fechaFin: '2026-12-26' }),
      habito({ id: 'lunes', configuracion: { dias: [1] } }),
      habito({ id: 'diario' }),
      habito({ id: 'domingo', configuracion: { dias: [7] } }),
    ),
  ).toEqual([
    ['hoy', ['diario', 'domingo']],
    ['otrosDias', ['lunes']],
    ['enPausa', ['pausado']],
    ['terminados', ['acabado']],
  ]);
  expect(grupos(habito())).toEqual([['hoy', ['h']]]);
  expect(grupos()).toEqual([]);
});

it('uno que se dejó en pausa y ya pasó su último día está terminado', () => {
  expect(
    agruparHabitos([habito({ activo: false, fechaFin: '2026-12-26' })], '2026-12-27')[0]?.grupo,
  ).toBe('terminados');
});
