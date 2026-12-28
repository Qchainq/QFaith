// Borrar del teléfono lo de una cuenta que ya no existe.
//
// Equivocarse aquí es irreversible: borrar de más es perder el contenido y la
// clave de alguien que sigue teniendo su cuenta.
import * as AlmacenSeguro from 'expo-secure-store';

import { guardarCuentaLocal, leerCuentaLocal } from '@shared/services/auth/cuentaLocal';
import {
  leerEliminacionesPedidas,
  recordarEliminacion,
} from '@shared/services/auth/eliminacionesPedidas';
import { guardarClaveMaestra, leerClaveMaestra } from '@shared/services/keys/almacenSeguro';

import { limpiarCuentasEliminadas } from '../limpiarCuentasEliminadas';

const preparar = async (duenio: string) => {
  await guardarClaveMaestra({ usuarioId: duenio, claveMaestraBase64: 'clave' });
  await guardarCuentaLocal({
    usuario: { id: duenio, correo: `${duenio}@ejemplo.invalid` },
    dispositivoId: 'd',
    sobres: [],
    sobrePorSubir: null,
    correoPorCambiar: null,
  });
};

const limpiar = (
  completadas: readonly string[] | Error,
  borrarContenido: (usuarioId: string) => Promise<void> = async () => undefined,
) =>
  limpiarCuentasEliminadas({
    completadas: async () => {
      if (completadas instanceof Error) throw completadas;
      return completadas;
    },
    borrarContenido,
  });

beforeEach(async () => {
  (AlmacenSeguro as unknown as { __almacen: Map<string, string> }).__almacen.clear();
  await preparar('ana');
  await recordarEliminacion('ana', 's-ana');
});

it('cuando el servidor lo confirma, no queda nada', async () => {
  const borrarContenido = jest.fn(async () => undefined);

  await expect(limpiar(['s-ana'], borrarContenido)).resolves.toEqual(['ana']);

  expect(borrarContenido).toHaveBeenCalledWith('ana');
  await expect(leerClaveMaestra('ana')).resolves.toBeNull();
  await expect(leerCuentaLocal()).resolves.toBeNull();
  await expect(leerEliminacionesPedidas()).resolves.toEqual({});
});

it.each([
  ['todavía no se ha ejecutado, o se canceló', []],
  ['no hay red', new Error('sin red')],
])('si %s, no toca nada', async (_, respuesta) => {
  const borrarContenido = jest.fn(async () => undefined);

  await expect(limpiar(respuesta, borrarContenido)).resolves.toEqual([]);

  expect(borrarContenido).not.toHaveBeenCalled();
  await expect(leerClaveMaestra('ana')).resolves.toBe('clave');
  await expect(leerCuentaLocal()).resolves.not.toBeNull();
  await expect(leerEliminacionesPedidas()).resolves.toEqual({ ana: 's-ana' });
});

it('sin ninguna pedida ni siquiera pregunta', async () => {
  await recordarEliminacion('ana', null);
  const completadas = jest.fn(async () => []);

  await limpiarCuentasEliminadas({ completadas, borrarContenido: async () => undefined });

  expect(completadas).not.toHaveBeenCalled();
});

it('si en el teléfono ya ha entrado otra persona, lo suyo no se toca', async () => {
  await preparar('luis');
  const borrarContenido = jest.fn(async () => undefined);

  await expect(limpiar(['s-ana'], borrarContenido)).resolves.toEqual(['ana']);

  expect(borrarContenido.mock.calls).toEqual([['ana']]);
  await expect(leerClaveMaestra('luis')).resolves.toBe('clave');
  expect((await leerCuentaLocal())?.usuario.id).toBe('luis');
});

it('si se queda a medias, las claves ya no están y se vuelve a intentar', async () => {
  const fallar = async () => {
    throw new Error('disco');
  };

  await expect(limpiar(['s-ana'], fallar)).resolves.toEqual([]);
  await expect(leerClaveMaestra('ana')).resolves.toBeNull();
  await expect(leerEliminacionesPedidas()).resolves.toEqual({ ana: 's-ana' });

  await expect(limpiar(['s-ana'])).resolves.toEqual(['ana']);
});

it('que una falle no impide limpiar las demás', async () => {
  await recordarEliminacion('luis', 's-luis');

  await expect(
    limpiar(['s-ana', 's-luis'], async (usuarioId) => {
      if (usuarioId === 'ana') throw new Error('disco');
    }),
  ).resolves.toEqual(['luis']);
});
