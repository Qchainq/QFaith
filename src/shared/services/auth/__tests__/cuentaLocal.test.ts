// De esta copia depende que alguien sin cobertura pueda abrir su diario.
import * as AlmacenSeguro from 'expo-secure-store';

import type { SecretoDeAcceso } from '@shared/services/crypto/contrasena';
import { DOMINIOS_CIFRADO } from '@shared/services/crypto/tipos';

import {
  apuntar,
  borrarCuentaLocal,
  cambiarCuentaLocal,
  guardarCuentaLocal,
  guardarSobrePorSubir,
  leerCuentaLocal,
  type CuentaLocal,
} from '../cuentaLocal';

const almacen = (AlmacenSeguro as unknown as { __almacen: Map<string, string> }).__almacen;

// Con todos los dominios, que es el tamaño real: no cabe en una sola entrada.
const CUENTA: CuentaLocal = {
  usuario: { id: 'usuario-1', correo: 'ana@ejemplo.invalid' },
  dispositivoId: 'dispositivo-1',
  sobres: DOMINIOS_CIFRADO.map((dominio) => ({
    keyId: `clave-${dominio}`,
    dominio,
    envoltorioBase64: 'x'.repeat(64),
    nonceBase64: 'y'.repeat(32),
    keyType: 'contenido',
    encryptionMethod: 'xchacha20poly1305',
    keyVersion: 1,
  })),
  sobrePorSubir: null,
  correoPorCambiar: null,
};

beforeEach(() => almacen.clear());

it('devuelve entera la cuenta guardada, aunque no quepa en una entrada', async () => {
  await guardarCuentaLocal(CUENTA);

  expect(await leerCuentaLocal()).toEqual(CUENTA);
  for (const valor of almacen.values()) expect(valor.length).toBeLessThanOrEqual(2048);
});

it('guarda el sobre que falta por subir y las claves maestras de antes', async () => {
  const completa: CuentaLocal = {
    ...CUENTA,
    sobres: CUENTA.sobres.map((sobre) => ({
      ...sobre,
      dominio: 'maestra',
      keyType: 'maestra_envuelta',
    })),
    sobrePorSubir: {
      envoltorioBase64: 'cerrada',
      nonceBase64: 'nonce',
      parametrosKdf: {
        algoritmo: 'argon2id',
        memoriaKiB: 19456,
        iteraciones: 2,
        paralelismo: 1,
        salBase64: 'sal',
      },
      version: 2,
      enLugarDe: 'la de antes',
      siSeCambio: true,
    },
  };
  await guardarCuentaLocal(completa);

  expect(await leerCuentaLocal()).toEqual(completa);
});

it('una copia de antes de que se apuntara lo que está a medias sigue valiendo', async () => {
  const { sobrePorSubir: _, correoPorCambiar: __, ...deAntes } = CUENTA;
  await guardarCuentaLocal(deAntes as CuentaLocal);

  expect(await leerCuentaLocal()).toEqual(CUENTA);
});

describe('apuntar lo que falta por subir', () => {
  const POR_SUBIR = {
    envoltorioBase64: 'cerrada',
    nonceBase64: 'nonce',
    parametrosKdf: {
      algoritmo: 'argon2id' as const,
      memoriaKiB: 19456,
      iteraciones: 2,
      paralelismo: 1,
      salBase64: 'sal',
    },
    version: 2,
    enLugarDe: 'la de antes',
    siSeCambio: false,
  };

  it('se apunta y se quita sin tocar lo demás', async () => {
    await guardarCuentaLocal(CUENTA);

    await expect(guardarSobrePorSubir(CUENTA.usuario.id, POR_SUBIR)).resolves.toBe(true);
    expect(await leerCuentaLocal()).toEqual({ ...CUENTA, sobrePorSubir: POR_SUBIR });
    await expect(guardarSobrePorSubir(CUENTA.usuario.id, null)).resolves.toBe(true);
    expect(await leerCuentaLocal()).toEqual(CUENTA);
  });

  it('un cambio de correo a medias se guarda entero, sin tocar lo demás', async () => {
    await guardarCuentaLocal(CUENTA);
    const { enLugarDe, siSeCambio: _, ...sobre } = POR_SUBIR;
    const correoPorCambiar = {
      correo: 'otra@ejemplo.invalid',
      actual: 'Q1.a' as SecretoDeAcceso,
      nueva: 'Q1.b' as SecretoDeAcceso,
      sobre,
      enLugarDe,
      pedidoEn: 7,
    };
    await expect(apuntar(CUENTA.usuario.id, { correoPorCambiar })).resolves.toBe(true);
    expect(await leerCuentaLocal()).toEqual({ ...CUENTA, correoPorCambiar });
    await expect(apuntar('otra', { correoPorCambiar: null })).resolves.toBe(false);
    expect((await leerCuentaLocal())?.correoPorCambiar).toEqual(correoPorCambiar);
  });

  it('no se lo apunta a otra persona, ni vuelve a abrir una sesión cerrada', async () => {
    await guardarCuentaLocal(CUENTA);
    await expect(guardarSobrePorSubir('otra', POR_SUBIR)).resolves.toBe(false);
    expect(await leerCuentaLocal()).toEqual(CUENTA);

    await borrarCuentaLocal();
    await expect(guardarSobrePorSubir(CUENTA.usuario.id, POR_SUBIR)).resolves.toBe(false);
    expect(almacen.size).toBe(0);
  });

  it('salir a la vez que se apunta algo no la deja escrita', async () => {
    await guardarCuentaLocal(CUENTA);

    await Promise.all([guardarSobrePorSubir(CUENTA.usuario.id, POR_SUBIR), borrarCuentaLocal()]);

    expect(await leerCuentaLocal()).toBeNull();
    expect(almacen.size).toBe(0);
  });

  it('dos cambios a la vez se guardan los dos', async () => {
    await guardarCuentaLocal(CUENTA);
    const usuario = { ...CUENTA.usuario, correo: 'otra@ejemplo.invalid' };

    await Promise.all([
      guardarSobrePorSubir(CUENTA.usuario.id, POR_SUBIR),
      cambiarCuentaLocal(CUENTA.usuario.id, (cuenta) => ({ ...cuenta, usuario })),
    ]);

    expect(await leerCuentaLocal()).toEqual({ ...CUENTA, usuario, sobrePorSubir: POR_SUBIR });
  });

  it('uno apuntado antes de que se pudiera dudar es seguro', async () => {
    const { siSeCambio: _, ...deAntes } = POR_SUBIR;
    await guardarCuentaLocal({ ...CUENTA, sobrePorSubir: deAntes } as CuentaLocal);

    expect((await leerCuentaLocal())?.sobrePorSubir).toEqual(POR_SUBIR);
  });
});

it('sin nada guardado no hay cuenta', async () => {
  expect(await leerCuentaLocal()).toBeNull();
});

it('borrarla no deja ningún trozo', async () => {
  await guardarCuentaLocal(CUENTA);
  await borrarCuentaLocal();

  expect(await leerCuentaLocal()).toBeNull();
  expect(almacen.size).toBe(0);
});

it.each([
  ['texto que no es JSON', '{roto'],
  ['una cuenta sin dispositivo', JSON.stringify({ ...CUENTA, dispositivoId: '' })],
  ['un dominio desconocido', JSON.stringify(CUENTA).replace('"diario"', '"inventado"')],
])('con %s cuenta como que no hay', async (_caso, bruto) => {
  await guardarCuentaLocal(CUENTA);
  almacen.clear();
  for (let i = 0; i * 1800 < bruto.length; i += 1) {
    almacen.set(`qfaith.cuenta_local.${i}`, bruto.slice(i * 1800, (i + 1) * 1800));
  }
  almacen.set('qfaith.cuenta_local.n', String(Math.ceil(bruto.length / 1800)));

  expect(await leerCuentaLocal()).toBeNull();
});

it('si el almacén no responde, no rompe el arranque', async () => {
  jest.mocked(AlmacenSeguro.getItemAsync).mockRejectedValueOnce(new Error('no disponible'));

  expect(await leerCuentaLocal()).toBeNull();
});
