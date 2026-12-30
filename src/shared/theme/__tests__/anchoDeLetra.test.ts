// Medir un renglón sin pintarlo. Lo que ocupa de verdad cada nombre se ha sumado con los
// archivos de letra: aquí se comprueba que la cuenta nunca se queda corta, ni se pasa mucho.
import { anchoEscrito, letraQueCabe } from '../anchoDeLetra';

it.each([
  ['titular', 'Lamentaciones 4', 8.14],
  ['titular', 'Deuteronomio 30', 8.348],
  ['titular', '1 Tesalonicenses 5', 8.893],
  ['titular', 'Song of Songs 8', 7.42],
  ['texto', '1 Tesalonicenses', 8.269],
  ['texto', '2 Thessalonians', 7.89],
  ['texto', 'Eclesiastés', 5.468],
  ['texto', 'Antiguo Testamento', 9.845],
] as const)('en la letra de %s, «%s» cabe en lo que se dice', (familia, texto, deVerdad) => {
  const dicho = anchoEscrito(texto, familia);
  expect(dicho).toBeGreaterThanOrEqual(deVerdad);
  expect(dicho).toBeLessThan(deVerdad * 1.04);
});

it('un acento no ocupa, se haya escrito como se haya escrito', () => {
  expect(anchoEscrito('Éxodo')).toBe(anchoEscrito('Exodo'));
  expect(anchoEscrito('Éxodo'.normalize('NFD'))).toBe(anchoEscrito('Exodo'));
});

it('lo de otro alfabeto se cuenta ancho, y nada escrito no pide una letra infinita', () => {
  expect(anchoEscrito('Генезис')).toBeGreaterThan(anchoEscrito('Genesis'));
  expect(Number.isFinite(letraQueCabe('', 100))).toBe(true);
});

it('dice con qué letra cabe', () => {
  const letra = letraQueCabe('1 Tesalonicenses', 106);
  expect(letra * anchoEscrito('1 Tesalonicenses')).toBeCloseTo(106);
});
