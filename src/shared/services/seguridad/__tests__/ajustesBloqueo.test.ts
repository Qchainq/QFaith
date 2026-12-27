// De esta copia depende que se pida la huella antes de enseñar nada. Lo que se
// fija aquí es hacia qué lado falla: ante cualquier duda, el que bloquea.
import * as AlmacenSeguro from 'expo-secure-store';

import {
  AJUSTES_BLOQUEO_POR_DEFECTO,
  guardarAjustesBloqueo,
  leerAjustesBloqueo,
} from '../ajustesBloqueo';
import { pideIdentificarseAlAbrir } from '../bloqueoAutomatico';

const almacen = (AlmacenSeguro as unknown as { __almacen: Map<string, string> }).__almacen;
const CLAVE = 'qfaith.ajustes_bloqueo';
const SIN_BLOQUEO = { pedirAlAbrir: false, segundosDeEspera: 0 };

beforeEach(() => almacen.clear());

it('devuelve lo que se guardó', async () => {
  await guardarAjustesBloqueo('ana', { pedirAlAbrir: true, segundosDeEspera: 300 });

  expect(await leerAjustesBloqueo('ana')).toEqual({ pedirAlAbrir: true, segundosDeEspera: 300 });
});

it('los valores por defecto bloquean', () => {
  expect(pideIdentificarseAlAbrir(AJUSTES_BLOQUEO_POR_DEFECTO)).toBe(true);
});

it('sin nada guardado usa los valores por defecto', async () => {
  expect(await leerAjustesBloqueo('ana')).toEqual(AJUSTES_BLOQUEO_POR_DEFECTO);
});

it('no aplica a una cuenta lo que eligió otra', async () => {
  // Que Ana no quiera bloqueo no puede dejar abierto el diario de Luis.
  await guardarAjustesBloqueo('ana', SIN_BLOQUEO);

  expect(await leerAjustesBloqueo('luis')).toEqual(AJUSTES_BLOQUEO_POR_DEFECTO);
});

it.each([
  ['un texto que no es JSON', '{roto'],
  ['un nulo', 'null'],
  ['un plazo que no es número', '{"usuarioId":"ana","pedirAlAbrir":false,"segundosDeEspera":"0"}'],
  ['un interruptor que no lo es', '{"usuarioId":"ana","pedirAlAbrir":0,"segundosDeEspera":0}'],
])('con %s usa los valores por defecto', async (_caso, bruto) => {
  almacen.set(CLAVE, bruto);

  expect(await leerAjustesBloqueo('ana')).toEqual(AJUSTES_BLOQUEO_POR_DEFECTO);
});

it('si el almacén no responde, bloquea en lugar de abrir', async () => {
  jest.mocked(AlmacenSeguro.getItemAsync).mockRejectedValueOnce(new Error('no disponible'));

  expect(await leerAjustesBloqueo('ana')).toEqual(AJUSTES_BLOQUEO_POR_DEFECTO);
});

it('no viaja a otro teléfono en una copia de seguridad', async () => {
  await guardarAjustesBloqueo('ana', SIN_BLOQUEO);

  expect(AlmacenSeguro.setItemAsync).toHaveBeenCalledWith(CLAVE, expect.any(String), {
    keychainAccessible: 'WHEN_UNLOCKED_THIS_DEVICE_ONLY',
  });
});
