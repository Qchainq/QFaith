// Este repositorio guarda lo que permite recuperar la cuenta. Un fallo aquí
// no se nota hasta que alguien pierde el teléfono, así que conviene fijar el
// formato y los casos raros.
import {
  descargarMaterialCuenta,
  subirSobreRecuperacion,
  subirSobresDeClave,
} from '../repositorioClaves';
import type { SobreClavePersistido } from '@shared/services/keys/servicioClaves';

import type { ClienteRest } from '../rest';

const USUARIO = '11111111-1111-4111-8111-111111111111';

const SOBRE_CLAVE = {
  keyId: 'clave-1',
  dominio: 'diario' as const,
  envoltorioBase64: 'envoltorio',
  nonceBase64: 'nonce-del-envoltorio',
  keyType: 'contenido' as const,
  encryptionMethod: 'xchacha20poly1305' as const,
  keyVersion: 1,
};

const SOBRE_RECUPERACION = {
  envoltorioBase64: 'maestra-envuelta',
  nonceBase64: 'nonce-de-recuperacion',
  parametrosKdf: {
    algoritmo: 'argon2id' as const,
    memoriaKiB: 19456,
    iteraciones: 2,
    paralelismo: 1,
    salBase64: 'c2FsLWRlLXBydWViYS0xNg==',
  },
  version: 2,
};

interface Llamada {
  readonly ruta: string;
  readonly cuerpo: unknown;
}

function crearRest(respuestas: { estado: number; filas: unknown[] }[]) {
  const llamadas: Llamada[] = [];
  const rest = {
    peticion: jest.fn(async (parametros: Record<string, unknown>) => {
      llamadas.push({ ruta: parametros.ruta as string, cuerpo: parametros.cuerpo });
      return { ...(respuestas.shift() ?? { estado: 200, filas: [] }), codigo: null };
    }),
    comoError: jest.fn(() => new Error('fallo del servidor')),
  } as unknown as ClienteRest;
  return { rest, llamadas };
}

describe('el sobre de la clave maestra', () => {
  const subir = (rest: ClienteRest, sustituye = false) =>
    subirSobreRecuperacion({
      rest,
      usuarioId: USUARIO,
      sobreRecuperacion: SOBRE_RECUPERACION,
      sustituye,
    });

  it('se sube con los parámetros que el servidor va a validar', async () => {
    const { rest, llamadas } = crearRest([{ estado: 201, filas: [] }]);

    await subir(rest);

    expect(llamadas[0]?.cuerpo).toEqual({
      user_id: USUARIO,
      recovery_method: 'contrasena',
      encrypted_recovery_envelope: 'maestra-envuelta',
      recovery_nonce: 'nonce-de-recuperacion',
      kdf_algorithm: 'argon2id',
      kdf_parameters: {
        memoriaKiB: 19456,
        iteraciones: 2,
        paralelismo: 1,
        salBase64: 'c2FsLWRlLXBydWViYS0xNg==',
      },
      recovery_version: 2,
    });
  });

  it('un rechazo del servidor no pasa por éxito', async () => {
    const { rest } = crearRest([{ estado: 409, filas: [] }]);

    await expect(subir(rest)).rejects.toThrow();
  });

  it.each([
    [false, '/recovery_configurations', undefined],
    [true, '/recovery_configurations?on_conflict=user_id', 'resolution=merge-duplicates'],
  ])('solo pisa el que hubiera si se le dice (%s)', async (sustituye, ruta, prefer) => {
    // Sin decírselo, encontrarse uno significa que otro teléfono se adelantó, y
    // pisarlo dejaría cerrado lo que ya tenga escrito.
    const { rest } = crearRest([]);

    await subir(rest, sustituye);

    const primera = (rest.peticion as jest.Mock).mock.calls[0]?.[0];
    expect(primera.ruta).toBe(ruta);
    expect(primera.prefer).toBe(prefer);
  });
});

describe('descarga del material', () => {
  const filaSobre = (parciales: Record<string, unknown> = {}) => ({
    key_id: 'clave-1',
    encrypted_key: JSON.stringify({ d: 'diario', n: 'nonce-del-envoltorio', k: 'envoltorio' }),
    encryption_method: 'xchacha20poly1305',
    key_version: 1,
    ...parciales,
  });

  const filaRecuperacion = {
    encrypted_recovery_envelope: 'maestra-envuelta',
    recovery_nonce: 'nonce-de-recuperacion',
    kdf_algorithm: 'argon2id',
    kdf_parameters: {
      memoriaKiB: 19456,
      iteraciones: 2,
      paralelismo: 1,
      salBase64: 'c2FsLWRlLXBydWViYS0xNg==',
    },
    recovery_version: 2,
  };

  it('reconstruye el sobre tal y como se subió', async () => {
    const { rest } = crearRest([
      { estado: 200, filas: [filaSobre()] },
      { estado: 200, filas: [filaRecuperacion] },
    ]);

    const material = await descargarMaterialCuenta({ rest });

    expect(material.sobresClaves).toEqual([SOBRE_CLAVE]);
    expect(material.sobreRecuperacion).toEqual(SOBRE_RECUPERACION);
  });

  it('trae también las claves maestras de antes', async () => {
    const { rest, llamadas } = crearRest([
      {
        estado: 200,
        filas: [filaSobre({ encrypted_key: JSON.stringify({ d: 'maestra', n: 'n', k: 'k' }) })],
      },
      { estado: 200, filas: [filaRecuperacion] },
    ]);

    const { sobresClaves } = await descargarMaterialCuenta({ rest });

    expect(llamadas[0]?.ruta).toContain('key_type=in.(contenido,maestra_envuelta)');
    expect(sobresClaves).toEqual([
      expect.objectContaining({ dominio: 'maestra', keyType: 'maestra_envuelta' }),
    ]);
  });

  it('una cuenta sin configuración de recuperación se distingue de un error', async () => {
    const { rest } = crearRest([
      { estado: 200, filas: [filaSobre()] },
      { estado: 200, filas: [] },
    ]);

    const material = await descargarMaterialCuenta({ rest });

    expect(material.sobreRecuperacion).toBeNull();
    expect(material.sobresClaves).toHaveLength(1);
  });

  it('descarta filas duplicadas de la misma clave', async () => {
    // Un alta reintentada pudo dejar dos filas idénticas.
    const { rest } = crearRest([
      { estado: 200, filas: [filaSobre(), filaSobre()] },
      { estado: 200, filas: [filaRecuperacion] },
    ]);

    const material = await descargarMaterialCuenta({ rest });

    expect(material.sobresClaves).toHaveLength(1);
  });

  it('una fila ilegible no tumba la restauración entera', async () => {
    const { rest } = crearRest([
      {
        estado: 200,
        filas: [
          filaSobre({ key_id: 'rota', encrypted_key: 'esto no es json' }),
          filaSobre({ key_id: 'buena' }),
        ],
      },
      { estado: 200, filas: [filaRecuperacion] },
    ]);

    const material = await descargarMaterialCuenta({ rest });

    // Perder una clave de dominio es malo; perder todas las demás por su
    // culpa sería peor.
    expect(material.sobresClaves.map((sobre) => sobre.keyId)).toEqual(['buena']);
  });

  it('descarta un envoltorio sin dominio: no se podría desenvolver', async () => {
    const { rest } = crearRest([
      { estado: 200, filas: [filaSobre({ encrypted_key: JSON.stringify({ k: 'solo-clave' }) })] },
      { estado: 200, filas: [filaRecuperacion] },
    ]);

    const material = await descargarMaterialCuenta({ rest });

    expect(material.sobresClaves).toHaveLength(0);
  });

  it('descarta un dominio desconocido: no abriría el envoltorio', async () => {
    // El dominio forma parte de los datos autenticados. Uno inventado no
    // desenvuelve nada y, si se dejara pasar, haría fallar la restauración
    // entera en lugar de perder solo esa clave.
    const { rest } = crearRest([
      {
        estado: 200,
        filas: [filaSobre({ encrypted_key: JSON.stringify({ d: 'inventado', n: 'n', k: 'k' }) })],
      },
      { estado: 200, filas: [filaRecuperacion] },
    ]);

    const material = await descargarMaterialCuenta({ rest });

    expect(material.sobresClaves).toHaveLength(0);
  });

  it('propaga el fallo del servidor', async () => {
    const { rest } = crearRest([
      { estado: 500, filas: [] },
      { estado: 200, filas: [] },
    ]);

    await expect(descargarMaterialCuenta({ rest })).rejects.toThrow();
  });
});

describe('subida de sobres de clave', () => {
  const subir = (
    rest: ClienteRest,
    sobresClaves: readonly SobreClavePersistido[] = [SOBRE_CLAVE],
  ) => subirSobresDeClave({ rest, usuarioId: USUARIO, sobresClaves });

  it('los inserta sin pedir resolver conflictos', async () => {
    const { rest, llamadas } = crearRest([{ estado: 201, filas: [] }]);

    await subir(rest);

    expect(llamadas).toHaveLength(1);
    expect(llamadas[0]?.ruta).toBe('/user_key_envelopes');
    expect(llamadas[0]?.cuerpo).toEqual([
      expect.objectContaining({ user_id: USUARIO, key_id: 'clave-1', key_type: 'contenido' }),
    ]);
  });

  it('guarda el nonce y el dominio junto al envoltorio', async () => {
    // La tabla no tiene columnas para ellos, y separarlos del criptograma
    // solo invitaría a desparejarlos.
    const { rest, llamadas } = crearRest([{ estado: 201, filas: [] }]);

    await subir(rest);

    const filas = llamadas[0]?.cuerpo as { encrypted_key: string }[];
    expect(JSON.parse(filas[0]?.encrypted_key ?? '{}')).toEqual({
      d: 'diario',
      n: 'nonce-del-envoltorio',
      k: 'envoltorio',
    });
  });

  it('dice cuál es una clave maestra de antes', async () => {
    const { rest, llamadas } = crearRest([{ estado: 201, filas: [] }]);

    await subir(rest, [{ ...SOBRE_CLAVE, dominio: 'maestra', keyType: 'maestra_envuelta' }]);

    expect(llamadas[0]?.cuerpo).toEqual([
      expect.objectContaining({ key_type: 'maestra_envuelta' }),
    ]);
  });

  it('un rechazo del servidor no pasa por éxito', async () => {
    const { rest } = crearRest([{ estado: 400, filas: [] }]);

    await expect(subir(rest)).rejects.toThrow();
  });

  it('sin nada que subir no llama al servidor', async () => {
    const { rest, llamadas } = crearRest([]);

    await subir(rest, []);

    expect(llamadas).toHaveLength(0);
  });
});
