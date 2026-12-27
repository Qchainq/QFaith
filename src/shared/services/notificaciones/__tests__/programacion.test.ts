// Horas: cómo se escriben, cómo se leen y cómo se guardan.
import { aHora, aMinutoDelDia, leerHora } from '../programacion';

it('lee una hora bien escrita', () => {
  expect(aMinutoDelDia('08:30')).toBe(510);
  expect(aMinutoDelDia('00:00')).toBe(0);
  expect(aMinutoDelDia('23:59')).toBe(1439);
});

it.each(['24:00', '8:30', '08:60', 'ocho y media', ''])('no da por guardada «%s»', (entrada) => {
  expect(aMinutoDelDia(entrada)).toBeNull();
});

it('vuelve a texto sin perder el cero inicial', () => {
  expect(aHora(510)).toBe('08:30');
  expect(aHora(0)).toBe('00:00');
  expect(aHora(1440 + 60)).toBe('01:00');
});

it.each([
  ['8', '08:00'],
  ['8:30', '08:30'],
  ['8.30', '08:30'],
  ['830', '08:30'],
  ['2045', '20:45'],
  [' 08:05 ', '08:05'],
  ['0:00', '00:00'],
])('entiende «%s» tal como se escribe en un teléfono', (escrito, hora) => {
  expect(leerHora(escrito)).toBe(hora);
});

it.each(['', '25', '24:00', '8:3', '8:60', '-8', 'ocho'])('no se inventa «%s»', (escrito) => {
  expect(leerHora(escrito)).toBeNull();
});
