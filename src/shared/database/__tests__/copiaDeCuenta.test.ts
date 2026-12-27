// Aquí están los cambios que el servidor todavía no tiene. Si esta copia se
// pierde o se cruza con la de otra persona, no hay de dónde recuperarlos.
import * as AlmacenSeguro from 'expo-secure-store';

import { borrarCopias, guardarCopia, leerCopia, type Copia } from '../copiaDeCuenta';

interface Fila {
  readonly tema: string;
  readonly silencio: boolean;
}

const almacen = (AlmacenSeguro as unknown as { __almacen: Map<string, string> }).__almacen;
const PARTIDA: Fila = { tema: 'system', silencio: false };
const COPIA: Copia<Fila> = {
  fila: { tema: 'dark', silencio: true },
  cambios: { tema: { antes: 'dark', ahora: 'light', enviado: 'light' } },
};

beforeEach(() => almacen.clear());

it('devuelve lo guardado, con lo pendiente', async () => {
  await guardarCopia('ajustes', 'ana', COPIA);

  expect(await leerCopia('ajustes', 'ana', PARTIDA)).toEqual(COPIA);
});

it('cada cuenta y cada parte tienen la suya, y una no borra la otra', async () => {
  await guardarCopia('ajustes', 'ana', COPIA);
  await guardarCopia('ajustes', 'luis', { fila: PARTIDA, cambios: {} });

  expect(await leerCopia('ajustes', 'ana', PARTIDA)).toEqual(COPIA);
  expect(await leerCopia('perfil', 'ana', PARTIDA)).toBeNull();
});

it('una columna que no existía cuando se guardó lleva su valor de partida', async () => {
  almacen.set('qfaith.ajustes.ana', JSON.stringify({ fila: { tema: 'dark' }, cambios: {} }));

  expect((await leerCopia('ajustes', 'ana', PARTIDA))?.fila).toEqual({
    tema: 'dark',
    silencio: false,
  });
});

it.each([
  ['no es JSON', '{'],
  ['no tiene la forma esperada', JSON.stringify({ fila: { tema: 'dark' } })],
])('si %s, es como si no hubiera', async (_caso, bruto) => {
  almacen.set('qfaith.ajustes.ana', bruto);

  expect(await leerCopia('ajustes', 'ana', PARTIDA)).toBeNull();
});

it('si el almacén no deja leer, lo dice: «vacío» llevaría a pisar lo pendiente', async () => {
  jest.mocked(AlmacenSeguro.getItemAsync).mockRejectedValueOnce(new Error('bloqueado'));

  await expect(leerCopia('ajustes', 'ana', PARTIDA)).rejects.toThrow('bloqueado');
});

it('se guarda en este teléfono y solo se lee con él desbloqueado', async () => {
  await guardarCopia('perfil', 'ana', COPIA);

  expect(AlmacenSeguro.setItemAsync).toHaveBeenLastCalledWith(
    'qfaith.perfil.ana',
    expect.any(String),
    { keychainAccessible: 'WHEN_UNLOCKED_THIS_DEVICE_ONLY' },
  );
});

it('borrar las de una cuenta borra las dos partes y ninguna otra', async () => {
  await guardarCopia('perfil', 'ana', COPIA);
  await guardarCopia('ajustes', 'ana', COPIA);
  await guardarCopia('ajustes', 'luis', COPIA);

  await borrarCopias('ana');

  expect([...almacen.keys()]).toEqual(['qfaith.ajustes.luis']);
});
