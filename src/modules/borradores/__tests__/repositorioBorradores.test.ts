// Lo que queda en el teléfono de algo que se estaba escribiendo.
import { z } from 'zod';

import { crearAlmacenEnMemoria } from '@shared/database/almacenEnMemoria';
import type { AlmacenLocal, BorradorLocal } from '@shared/database/tipos';
import { descifrar } from '@shared/services/crypto/servicioCriptografia';
import {
  bloquear,
  claveDeDominio,
  clavesDerivadas,
  inicializarCuenta,
  olvidarDispositivo,
} from '@shared/services/keys/servicioClaves';
import { llaveDePrueba } from '@shared/testing/llave';

import type { ContenidoBorrador } from '../models/borrador';
import { crearRepositorioBorradores } from '../repositories/repositorioBorradores';

const USUARIO = 'usuario-1';
const NUEVA = { tipo: 'journal_entries', clave: 'nuevo' } as const;
const NADA = { contenido: null, ilegible: false };
const ILEGIBLE = { contenido: null, ilegible: true };

const esquema = z.object({ titulo: z.string() });
const escrito = (titulo: string): ContenidoBorrador<{ titulo: string }> => ({
  partida: { titulo: '' },
  valores: { titulo },
});

let almacen: AlmacenLocal;
beforeEach(async () => {
  bloquear();
  await olvidarDispositivo(USUARIO);
  await inicializarCuenta({ usuarioId: USUARIO, llave: llaveDePrueba() });
  almacen = crearAlmacenEnMemoria();
});

const repositorioDe = (usuarioId = USUARIO) =>
  crearRepositorioBorradores({
    almacen,
    usuarioId,
    claveDeDominio,
    claveHash: () => clavesDerivadas().claveHash,
  });

async function elGuardado(): Promise<BorradorLocal> {
  const guardado = await almacen.obtenerBorrador(NUEVA.tipo, NUEVA.clave);
  if (guardado === null) throw new Error('no se guardó');
  return guardado;
}

it('se recupera lo que se escribió y de qué se partía', async () => {
  await repositorioDe().guardar(NUEVA, escrito('Un día largo'));

  expect(await repositorioDe().leer(NUEVA, esquema)).toEqual({
    contenido: escrito('Un día largo'),
    ilegible: false,
  });
});

it('en el teléfono queda cifrado', async () => {
  await repositorioDe().guardar(NUEVA, escrito('Un día largo'));

  expect(JSON.stringify(await elGuardado())).not.toMatch(/día largo|titulo/);
});

it('se cierra con la clave de lo que va a ser, y atado a su formulario', async () => {
  await repositorioDe().guardar(NUEVA, escrito('Un día largo'));
  const { sobre } = await elGuardado();
  const abrir = (vinculo: object) => () =>
    descifrar({
      sobre,
      clave: claveDeDominio('diario'),
      vinculo: {
        usuarioId: USUARIO,
        tipoEntidad: 'borrador:journal_entries',
        entidadId: 'nuevo',
        ...vinculo,
      },
    });

  expect(abrir({})()).toContain('Un día largo');
  expect(abrir({ entidadId: 'otra' })).toThrow();
  expect(abrir({ usuarioId: 'usuario-2' })).toThrow();
  // Puesto entre las entradas de verdad tampoco pasaría por una.
  expect(abrir({ tipoEntidad: 'journal_entries' })).toThrow();
});

it('sin nada a medias no hay nada que enseñar', async () => {
  expect(await repositorioDe().leer(NUEVA, esquema)).toEqual(NADA);
});

it('lo que no se puede abrir se distingue de que no haya nada', async () => {
  await repositorioDe().guardar(NUEVA, escrito('Un día largo'));
  const guardado = await elGuardado();
  await almacen.guardarBorrador({
    ...guardado,
    sobre: { ...guardado.sobre, encryptedPayload: guardado.sobre.nonce },
  });

  expect(await repositorioDe().leer(NUEVA, esquema)).toEqual(ILEGIBLE);
});

it('de una versión en la que el formulario era otro, tampoco se abre', async () => {
  await repositorioDe().guardar(NUEVA, escrito('Un día largo'));

  expect(await repositorioDe().leer(NUEVA, z.object({ cuerpo: z.string() }))).toEqual(ILEGIBLE);
});

it('con la aplicación bloqueada falla, que no es lo mismo que no poder abrirlo nunca', async () => {
  await repositorioDe().guardar(NUEVA, escrito('Un día largo'));
  bloquear();

  await expect(repositorioDe().leer(NUEVA, esquema)).rejects.toThrow();
});

it('si se bloquea justo después, lo que se estaba guardando ya va cerrado', async () => {
  const guardado = repositorioDe().guardar(NUEVA, escrito('La última palabra'));
  bloquear();

  await guardado;
  expect(await almacen.listarBorradores()).toHaveLength(1);
});

it('lista lo que hay a medias, lo último primero, y solo de lo que sabe abrir', async () => {
  const dejar = (tipo: string, clave: string, minuto: number) =>
    almacen.guardarBorrador({
      tipo,
      clave,
      sobre: {} as BorradorLocal['sobre'],
      guardadoEn: `2026-08-01T10:0${minuto}:00.000Z`,
    });
  await dejar('prayers', 'nuevo', 1);
  await dejar('de_otra_version', 'nuevo', 2);
  await dejar('journal_entries', 'a', 3);
  // Un mensaje sin enviar no es algo que haya que terminar.
  await dejar('ai_messages', 'nuevo', 4);
  // Ni el cronómetro que está en marcha, que solo se apunta para no perder la cuenta.
  await dejar('teachings', 'interno:cronometro', 5);

  expect(await repositorioDe().listar()).toEqual([
    { tipo: 'journal_entries', clave: 'a' },
    { tipo: 'prayers', clave: 'nuevo' },
  ]);
});

describe('de uno en uno', () => {
  /** Hace que lo siguiente tarde, para que lo de después pueda adelantarlo. */
  function tarda(metodo: 'guardarBorrador' | 'quitarBorrador'): void {
    const deVerdad = almacen[metodo] as (...datos: unknown[]) => Promise<void>;
    jest.spyOn(almacen, metodo).mockImplementationOnce(async (...datos: unknown[]) => {
      await new Promise((seguir) => setTimeout(seguir, 20));
      return deVerdad(...datos);
    });
  }

  it('lo que se descarta mientras se guardaba no resucita', async () => {
    tarda('guardarBorrador');
    const guardado = repositorioDe().guardar(NUEVA, escrito('No era nada'));
    const quitado = repositorioDe().quitar(NUEVA);

    await Promise.all([guardado, quitado]);
    expect(await almacen.listarBorradores()).toEqual([]);
  });

  it('quien abre otro igual enseguida no se encuentra lo que acaba de descartar', async () => {
    await repositorioDe().guardar(NUEVA, escrito('No era nada'));
    tarda('quitarBorrador');
    void repositorioDe().quitar(NUEVA);

    // Desde otra pantalla: la cola es la misma aunque el repositorio no lo sea.
    expect(await repositorioDe().leer(NUEVA, esquema)).toEqual(NADA);
  });

  it('uno que falla no deja atascados a los demás', async () => {
    jest.spyOn(almacen, 'guardarBorrador').mockRejectedValueOnce(new Error('disco lleno'));

    await expect(repositorioDe().guardar(NUEVA, escrito('Uno'))).rejects.toThrow('disco lleno');
    await repositorioDe().guardar(NUEVA, escrito('Dos'));
    expect((await repositorioDe().leer(NUEVA, esquema)).contenido).toEqual(escrito('Dos'));
  });
});
