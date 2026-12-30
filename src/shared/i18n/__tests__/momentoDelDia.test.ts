import { momentoDelDia, momentoDelMinuto } from '../momentoDelDia';

it.each([
  [4, 'noche'],
  [5, 'manana'],
  [11, 'manana'],
  [12, 'tarde'],
  [18, 'tarde'],
  [19, 'noche'],
  [0, 'noche'],
] as const)('a las %s saluda de %s', (hora, momento) => {
  // La hora del teléfono, no la de UTC: en América serían cinco horas de más.
  expect(momentoDelDia(new Date(2026, 11, 27, hora, 30))).toBe(momento);
  expect(momentoDelMinuto(hora * 60 + 30)).toBe(momento);
});
