// Lo que queda en el teléfono de una cuenta que ya no existe.
import { crearAlmacenSqlite } from '@shared/database/almacenSqlite';
import { abrirBaseCifrada } from '@shared/database/baseCifrada';
import { borrarCopias } from '@shared/database/copiaDeCuenta';
import type { EjecutorSql } from '@shared/database/ejecutorSql';
import { borrarArchivosDe } from '@shared/services/storage/sistemaDeArchivosExpo';
import { crearTelefono, type Telefono } from '@shared/testing/telefonoConBase';

import { borrarContenidoLocal } from '../services/borrarContenidoLocal';

let mockAbrir: () => Promise<EjecutorSql>;
jest.mock('@shared/database/ejecutorExpo', () => ({ crearEjecutorExpo: () => mockAbrir() }));
jest.mock('@shared/database/copiaDeCuenta', () => ({ borrarCopias: jest.fn() }));
jest.mock('@shared/services/storage/sistemaDeArchivosExpo', () => ({
  borrarArchivosDe: jest.fn(),
}));

let telefono: Telefono;
beforeEach(async () => {
  telefono = crearTelefono();
  mockAbrir = () => abrirBaseCifrada(telefono.abrirAplicacion().piezas);
  for (const quien of ['ana', 'luis']) {
    const almacen = await crearAlmacenSqlite(await mockAbrir(), quien);
    await almacen.escribirCursorSincronizacion(7);
  }
});
afterEach(() => telefono.tirar());

const porDondeIba = async (quien: string) =>
  (await crearAlmacenSqlite(await mockAbrir(), quien)).leerCursorSincronizacion();

it('se borra lo suyo, y nada de los demás', async () => {
  await borrarContenidoLocal('ana');

  expect(await porDondeIba('ana')).toBe(0);
  expect(await porDondeIba('luis')).toBe(7);
  expect(borrarArchivosDe).toHaveBeenCalledWith('ana');
  expect(borrarCopias).toHaveBeenCalledWith('ana');
});

it('si falta la clave de la base, se borra lo que hay fuera de ella', async () => {
  telefono.llavero.clave = null;

  await borrarContenidoLocal('ana');

  expect(borrarArchivosDe).toHaveBeenCalledWith('ana');
  expect(borrarCopias).toHaveBeenCalledWith('ana');
  // Puede tener lo de alguien más: tirarla lo decide esa persona.
  expect(telefono.archivos()).toEqual(['qfaith.db']);
});

it('si no se abre por otra cosa, se dice, para volver a probar', async () => {
  mockAbrir = async () => Promise.reject(new Error('database or disk is full'));

  await expect(borrarContenidoLocal('ana')).rejects.toThrow('full');
  expect(borrarArchivosDe).not.toHaveBeenCalled();
});
