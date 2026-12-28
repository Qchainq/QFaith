// Qué versículos se enseñan de lo subrayado, y cómo se citan.
import { versiculosLegibles, versiculosMarcados, type Subrayado } from '../models/biblia';

const subrayado = (versiculoInicio: number, versiculoFin = versiculoInicio): Subrayado => ({
  id: `${versiculoInicio}-${versiculoFin}`,
  traduccionId: 't1',
  libro: 'RUT',
  capitulo: 3,
  versiculoInicio,
  versiculoFin,
  estilo: 'amarillo',
  nota: '',
  creadoEn: '2026-08-01T10:00:00.000Z',
});

it('los versículos marcados salen una vez y en orden de lectura', () => {
  // Marcados en otro orden, y dos veces el mismo pasaje.
  expect(versiculosMarcados([subrayado(12), subrayado(4, 6), subrayado(5, 7)])).toEqual([
    4, 5, 6, 7, 12,
  ]);
});

it.each([
  [[5], '5'],
  [[5, 6], '5-6'],
  [[5, 6, 7], '5-7'],
  [[3, 5, 6, 7, 9], '3, 5-7, 9'],
  [[], ''],
])('%j se cita «%s»', (numeros, cita) => {
  expect(versiculosLegibles(numeros)).toBe(cita);
});
