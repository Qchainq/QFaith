// La clave de la base: una por teléfono, y ninguna que no se vaya a poder recuperar.
import * as AlmacenSeguro from 'expo-secure-store';

import { estrenarClaveDeLaBase, leerClaveDeLaBase } from '../claveDeLaBase';

const almacen = (AlmacenSeguro as unknown as { __almacen: Map<string, string> }).__almacen;
const leer = jest.mocked(AlmacenSeguro.getItemAsync);
beforeEach(() => almacen.clear());

it('son 256 bits al azar, y se vuelve a leer la misma', async () => {
  const clave = await estrenarClaveDeLaBase();

  expect(clave).toMatch(/^[0-9a-f]{64}$/);
  expect(await leerClaveDeLaBase()).toBe(clave);
  expect(await estrenarClaveDeLaBase()).not.toBe(clave);
});

it('no sale de este teléfono, y solo se lee desbloqueado', async () => {
  await estrenarClaveDeLaBase();

  expect(AlmacenSeguro.setItemAsync).toHaveBeenCalledWith('qfaith.clave_base', expect.any(String), {
    keychainAccessible: AlmacenSeguro.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });
});

it('sin ella no hay nada, y lo que no tenga su forma tampoco vale', async () => {
  expect(await leerClaveDeLaBase()).toBeNull();
  for (const otra of ['', 'corta', 'g'.repeat(64), `${'a'.repeat(64)}'; drop`]) {
    almacen.set('qfaith.clave_base', otra);
    expect(await leerClaveDeLaBase()).toBeNull();
  }
});

it('que el almacén falle no es que no la haya', async () => {
  leer.mockRejectedValueOnce(new Error('bloqueado'));

  await expect(leerClaveDeLaBase()).rejects.toThrow('bloqueado');
});

it('una que el almacén no devuelve no llega a usarse, y no sale en el error', async () => {
  leer.mockResolvedValueOnce(null);

  const fallo = await estrenarClaveDeLaBase().catch((causa: unknown) => causa);

  expect(fallo).toMatchObject({ codigo: 'ALMACEN_SEGURO_NO_DISPONIBLE' });
  expect(JSON.stringify(fallo)).not.toContain(almacen.get('qfaith.clave_base'));
});
