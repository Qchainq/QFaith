// Cómo se llama cada aparato en la lista de dispositivos.
import { Platform } from 'react-native';

import { modeloDelAparato } from '../modeloDelAparato';

const deAntes = { OS: Platform.OS, isPad: (Platform as { isPad?: boolean }).isPad };
const poner = (cambio: object): void => {
  for (const [clave, value] of Object.entries(cambio)) {
    Object.defineProperty(Platform, clave, { configurable: true, get: () => value });
  }
};
afterEach(() => poner(deAntes));

it.each([
  [{ Manufacturer: 'samsung', Model: 'SM-S901B' }, 'Samsung SM-S901B'],
  [{ Manufacturer: 'Xiaomi', Model: 'Redmi Note 12' }, 'Xiaomi Redmi Note 12'],
  // Ya la lleva delante: no se dice dos veces.
  [{ Manufacturer: 'motorola', Model: 'motorola edge 40' }, 'motorola edge 40'],
])('en Android, la marca y el modelo: %j', (constants, seLlama) => {
  poner({ OS: 'android', constants });
  expect(modeloDelAparato()).toBe(seLlama);
});

it.each([
  [false, 'iPhone'],
  [true, 'iPad'],
])('en iOS no se sabe cuál es, solo si es una tableta (%s)', (isPad, seLlama) => {
  poner({ OS: 'ios', isPad });
  expect(modeloDelAparato()).toBe(seLlama);
});

it('en lo demás no se dice nada', () => {
  poner({ OS: 'web' });
  expect(modeloDelAparato()).toBeUndefined();
});
