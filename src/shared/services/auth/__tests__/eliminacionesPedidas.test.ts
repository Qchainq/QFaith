// Lo que el teléfono recuerda de las eliminaciones pedidas.
import * as AlmacenSeguro from 'expo-secure-store';

import { almacenamientoSesionSegura } from '../../supabase/almacenamientoSesion';
import { leerEliminacionesPedidas, recordarEliminacion } from '../eliminacionesPedidas';

const almacen = (AlmacenSeguro as unknown as { __almacen: Map<string, string> }).__almacen;

beforeEach(() => almacen.clear());

it('sin nada pedido no hay nada que recordar', async () => {
  await expect(leerEliminacionesPedidas()).resolves.toEqual({});
});

it('recuerda la de cada cuenta por separado', async () => {
  await recordarEliminacion('ana', 's-1');
  await recordarEliminacion('luis', 's-2');
  await recordarEliminacion('ana', 's-3');

  await expect(leerEliminacionesPedidas()).resolves.toEqual({ ana: 's-3', luis: 's-2' });
});

it('al cancelarla olvida esa y solo esa', async () => {
  await recordarEliminacion('ana', 's-1');
  await recordarEliminacion('luis', 's-2');

  await recordarEliminacion('ana', null);
  await expect(leerEliminacionesPedidas()).resolves.toEqual({ luis: 's-2' });

  await recordarEliminacion('luis', null);
  expect(almacen.size).toBe(0);
});

it('no escribe si no cambia nada: se mira en cada apertura', async () => {
  await recordarEliminacion('ana', 's-1');
  const escribir = jest.spyOn(almacenamientoSesionSegura, 'setItem');
  const borrar = jest.spyOn(almacenamientoSesionSegura, 'removeItem');

  await recordarEliminacion('ana', 's-1');
  await recordarEliminacion('luis', null);

  expect(escribir).not.toHaveBeenCalled();
  expect(borrar).not.toHaveBeenCalled();
});

it('una copia estropeada cuenta como que no hay ninguna', async () => {
  await almacenamientoSesionSegura.setItem('qfaith.eliminaciones_pedidas', '{"ana":3}');
  await expect(leerEliminacionesPedidas()).resolves.toEqual({});

  await almacenamientoSesionSegura.setItem('qfaith.eliminaciones_pedidas', 'no es json');
  await expect(leerEliminacionesPedidas()).resolves.toEqual({});
});
