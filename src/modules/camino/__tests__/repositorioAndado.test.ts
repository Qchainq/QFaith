// Lo andado hoy se guarda cifrado, y mañana ya no está.
import { crearAlmacenEnMemoria } from '@shared/database/almacenEnMemoria';
import type { AlmacenLocal } from '@shared/database/tipos';
import {
  claveDeDominio,
  clavesDerivadas,
  inicializarCuenta,
} from '@shared/services/keys/servicioClaves';
import { llaveDePrueba } from '@shared/testing/llave';

import { alPasar, alSaltar, sinAndar } from '../models/andado';
import { crearRepositorioAndado, TIPO_ANDADO } from '../repositories/repositorioAndado';

const USUARIO = 'usuario-1';
const HOY = '2026-12-31';
const MANANA = '2027-01-01';

let almacen: AlmacenLocal;
const repositorio = () =>
  crearRepositorioAndado({
    almacen,
    usuarioId: USUARIO,
    clave: () => claveDeDominio('agenda'),
    claveHash: () => clavesDerivadas().claveHash,
  });
const loGuardado = () => almacen.obtenerDescarga(TIPO_ANDADO, 'camino');

beforeEach(async () => {
  await inicializarCuenta({ usuarioId: USUARIO, llave: llaveDePrueba() });
  almacen = crearAlmacenEnMemoria();
});

it('sin haber andado no hay nada, y no se guarda por mirarlo', async () => {
  expect(await repositorio().leer(HOY)).toEqual(sinAndar(HOY));
  expect(await loGuardado()).toBeNull();
});

it('se recuerda por dónde se iba, sumando a lo de antes', async () => {
  await repositorio().cambiar(HOY, (andado) => alPasar(andado, 'lee'));
  await repositorio().cambiar(HOY, (andado) => alSaltar(andado, 'ora'));
  expect(await repositorio().leer(HOY)).toEqual({
    dia: HOY,
    pasados: ['lee'],
    saltados: ['ora'],
    acabado: false,
  });
});

it('en el teléfono no se ve qué se hizo ni qué día', async () => {
  await repositorio().cambiar(HOY, (andado) => alPasar(andado, 'atiende:cita:Café con Marta'));
  const guardado = await loGuardado();
  expect(guardado?.descargadoEn).toBe('');
  const escrito = JSON.stringify(guardado, (_, valor: unknown) =>
    valor instanceof Uint8Array ? String.fromCharCode(...valor) : valor,
  );
  for (const secreto of ['atiende', 'Marta', HOY]) expect(escrito).not.toContain(secreto);
});

it('al día siguiente se olvida: ni se guarda ni se cuenta', async () => {
  await repositorio().cambiar(HOY, (andado) => alPasar(andado, 'lee'));
  expect(await repositorio().leer(MANANA)).toEqual(sinAndar(MANANA));
  expect(await loGuardado()).toBeNull();

  await repositorio().cambiar(HOY, (andado) => alPasar(andado, 'lee'));
  await repositorio().cambiar(MANANA, (andado) => alPasar(andado, 'ora'));
  expect((await repositorio().leer(MANANA)).pasados).toEqual(['ora']);
});

it('quien dejó abierto el de anoche no borra lo de hoy al terminarlo', async () => {
  await repositorio().cambiar(MANANA, (andado) => alPasar(andado, 'lee'));
  await repositorio().cambiar(HOY, (andado) => alPasar(andado, 'ora'));
  expect(await repositorio().leer(HOY)).toEqual(sinAndar(HOY));
  expect((await repositorio().leer(MANANA)).pasados).toEqual(['lee']);
});

it('lo que no se entiende o es de otra persona se da por no andado', async () => {
  await repositorio().cambiar(HOY, (andado) => ({ ...andado, pasados: 'roto' as never }));
  expect(await repositorio().leer(HOY)).toEqual(sinAndar(HOY));

  await repositorio().cambiar(HOY, (andado) => alPasar(andado, 'lee'));
  const deOtra = crearRepositorioAndado({
    almacen,
    usuarioId: 'usuario-2',
    clave: () => claveDeDominio('agenda'),
    claveHash: () => clavesDerivadas().claveHash,
  });
  expect((await deOtra.leer(HOY)).pasados).toEqual([]);
});
