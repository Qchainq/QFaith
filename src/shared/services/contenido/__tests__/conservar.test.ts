// Que corregir algo no se lleve por delante lo que esta versión no entiende.
import { z } from 'zod';

import { crearAlmacenEnMemoria } from '@shared/database/almacenEnMemoria';
import type { RegistroLocal } from '@shared/database/tipos';
import {
  cifrar,
  crearClaveContenido,
  derivarClaves,
  descifrar,
  generarClaveMaestra,
} from '@shared/services/crypto/servicioCriptografia';
import type { SobreCifrado } from '@shared/services/crypto/tipos';

import { cifrarConservando, conservando, sobreQueSeCorrige } from '../conservar';

const CIFRADO = {
  clave: crearClaveContenido('diario'),
  claveHash: derivarClaves(generarClaveMaestra()).claveHash,
  vinculo: { usuarioId: 'usuario-1', tipoEntidad: 'journal_entries', entidadId: 'entrada-1' },
};

const sobreCon = (contenido: unknown): SobreCifrado =>
  cifrar({ ...CIFRADO, contenido: JSON.stringify(contenido) });

const loQueDice = (sobre: SobreCifrado): unknown =>
  JSON.parse(descifrar({ sobre, clave: CIFRADO.clave, vinculo: CIFRADO.vinculo }));

describe('conservando', () => {
  const habia = { clase: 'desconocida', titulo: 'Hoy', color: 'verde' };
  const leido = { clase: 'general', titulo: 'Hoy' };

  it('lo que nadie ha cambiado se queda como estaba, se entendiera o no', () => {
    expect(conservando(habia, leido, { clase: 'general', titulo: 'Ayer' })).toEqual({
      clase: 'desconocida',
      titulo: 'Ayer',
      color: 'verde',
    });
  });

  it('lo que se cambia a propósito, se cambia', () => {
    expect(conservando(habia, leido, { clase: 'gratitud', titulo: 'Hoy' })).toEqual({
      clase: 'gratitud',
      titulo: 'Hoy',
      color: 'verde',
    });
  });

  it('un campo que todavía no existía no aparece hasta que se usa', () => {
    const conPersonas = { ...leido, personas: [] as string[] };

    expect(conservando(habia, conPersonas, conPersonas)).toEqual(habia);
    expect(conservando(habia, conPersonas, { ...conPersonas, personas: ['Marta'] })).toEqual({
      ...habia,
      personas: ['Marta'],
    });
  });

  it('si no había nada, o no se pudo leer, vale lo nuevo', () => {
    const nuevo = { titulo: 'Hoy' };
    expect(conservando(null, null, nuevo)).toEqual(nuevo);
    expect(conservando(habia, null, nuevo)).toEqual(nuevo);
  });
});

describe('cifrarConservando', () => {
  const esquema = z.object({ titulo: z.string(), pasajes: z.array(z.string()).catch([]) });
  const corregir = (habia: SobreCifrado | null, titulo: string, pasajes: string[] = []) =>
    cifrarConservando({ ...CIFRADO, esquema, contenido: { titulo, pasajes }, habia });

  it('conserva los campos de más, y los que no tienen la forma de aquí', () => {
    const habia = sobreCon({ titulo: 'Hoy', pasajes: { salmos: 3 }, color: 'verde' });

    expect(loQueDice(corregir(habia, 'Ayer'))).toEqual({
      titulo: 'Ayer',
      pasajes: { salmos: 3 },
      color: 'verde',
    });
    expect(loQueDice(corregir(habia, 'Hoy', ['JHN']))).toEqual({
      titulo: 'Hoy',
      pasajes: ['JHN'],
      color: 'verde',
    });
  });

  it('sin cambiar nada, el resumen es el mismo: no cuenta como un cambio', () => {
    const habia = sobreCon({ color: 'verde', titulo: 'Hoy' });
    expect(corregir(habia, 'Hoy').contentHash).toBe(habia.contentHash);
  });

  it('lo que solo anota la aplicación se guarda, y no cuenta como un cambio', () => {
    const conRastro = (titulo: string, pasajes: string[]) =>
      cifrarConservando({
        ...CIFRADO,
        esquema,
        contenido: { titulo, pasajes },
        loQueNadieEscribe: ['pasajes'],
        habia: null,
      });
    const uno = conRastro('Hoy', ['JHN']);
    expect(loQueDice(uno)).toEqual({ titulo: 'Hoy', pasajes: ['JHN'] });
    expect(conRastro('Hoy', ['PSA']).contentHash).toBe(uno.contentHash);
    expect(conRastro('Hoy', []).contentHash).toBe(sobreCon({ titulo: 'Hoy' }).contentHash);
    expect(conRastro('Ayer', ['JHN']).contentHash).not.toBe(uno.contentHash);
  });

  it.each([
    ['nada', null],
    ['algo que no es un objeto', sobreCon('suelto')],
    ['algo que no se abre', { ...sobreCon({ titulo: 'Hoy' }), keyId: 'otra-clave' }],
  ])('si había %s, se guarda lo nuevo', (_que, habia) => {
    expect(loQueDice(corregir(habia, 'Ayer'))).toEqual({ titulo: 'Ayer', pasajes: [] });
  });
});

describe('sobreQueSeCorrige', () => {
  const deAhora = sobreCon({ titulo: 'Ahora' });
  const deAntes = sobreCon({ titulo: 'Al abrir' });
  const registro = {
    id: 'entrada-1',
    usuarioId: 'usuario-1',
    tipoEntidad: 'journal_entries',
    sobre: deAhora,
    metadatos: {},
    version: 1,
    revisionRemota: 0,
    estado: 'nuevo',
    creadoEn: '2026-08-01T00:00:00.000Z',
    actualizadoEn: '2026-08-01T00:00:00.000Z',
    eliminadoEn: null,
    dispositivoId: null,
  } satisfies RegistroLocal;
  const borrado = '2026-08-02T00:00:00.000Z';
  const conMarca = (sobre: SobreCifrado, eliminadoEn: string | null) => ({
    sobre,
    metadatos: {},
    eliminadoEn,
  });

  it.each([
    ['sin formulario, lo que hay ahora', undefined, null, deAhora],
    ['sin formulario, lo de la papelera no cuenta', undefined, borrado, null],
    ['con formulario, lo que se abrió', conMarca(deAntes, null), null, deAntes],
    ['con formulario, si entonces no había nada', null, null, null],
    ['con formulario, si estaba en la papelera', conMarca(deAntes, borrado), null, null],
  ])('%s', async (_cual, marca, eliminadoEn, esperado) => {
    const almacen = crearAlmacenEnMemoria();
    await almacen.guardar({ ...registro, eliminadoEn });

    expect(await sobreQueSeCorrige(almacen, 'journal_entries', 'entrada-1', marca)).toEqual(
      esperado,
    );
  });
});
