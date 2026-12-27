// Este repositorio guarda lo que permite recuperar la cuenta. Un fallo aquí
// no se nota hasta que alguien pierde el teléfono, así que conviene fijar el
// formato y los casos raros.
import {
  descargarMaterialCuenta,
  subirMaterialCuenta,
  subirSobresDeClave,
} from '../repositorioClaves';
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
  version: 1,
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

describe('subida del material', () => {
  it('guarda el nonce y el dominio junto al envoltorio', async () => {
    // La tabla no tiene columnas para ellos, y separarlos del criptograma
    // solo invitaría a desparejarlos.
    const { rest, llamadas } = crearRest([
      { estado: 201, filas: [] },
      { estado: 201, filas: [] },
    ]);

    await subirMaterialCuenta({
      rest,
      usuarioId: USUARIO,
      sobresClaves: [SOBRE_CLAVE],
      sobreRecuperacion: SOBRE_RECUPERACION,
    });

    const filas = llamadas[1]?.cuerpo as { encrypted_key: string; user_id: string }[];
    expect(filas[0]?.user_id).toBe(USUARIO);
    expect(JSON.parse(filas[0]?.encrypted_key ?? '{}')).toEqual({
      d: 'diario',
      n: 'nonce-del-envoltorio',
      k: 'envoltorio',
    });
  });

  it('envía los parámetros de derivación que el servidor va a validar', async () => {
    const { rest, llamadas } = crearRest([
      { estado: 201, filas: [] },
      { estado: 201, filas: [] },
    ]);

    await subirMaterialCuenta({
      rest,
      usuarioId: USUARIO,
      sobresClaves: [SOBRE_CLAVE],
      sobreRecuperacion: SOBRE_RECUPERACION,
    });

    expect(llamadas[0]?.cuerpo).toMatchObject({
      kdf_algorithm: 'argon2id',
      kdf_parameters: { memoriaKiB: 19456, iteraciones: 2 },
    });
  });

  it.each([
    ['la configuración de recuperación', [403], 1],
    ['los sobres', [201, 403], 2],
  ])('falla si no llega %s', async (_que, estados, peticiones) => {
    // Los sobres van los últimos: mientras no estén, la cuenta sigue por
    // estrenar. Al revés quedaba con claves y sin forma de recuperarlas.
    const { rest, llamadas } = crearRest(estados.map((estado) => ({ estado, filas: [] })));

    await expect(
      subirMaterialCuenta({
        rest,
        usuarioId: USUARIO,
        sobresClaves: [SOBRE_CLAVE],
        sobreRecuperacion: SOBRE_RECUPERACION,
      }),
    ).rejects.toThrow();
    expect(llamadas).toHaveLength(peticiones);
    expect(llamadas[0]?.ruta).toMatch(/^\/recovery_configurations/);
  });

  it.each([
    [undefined, '/recovery_configurations', undefined],
    [true, '/recovery_configurations?on_conflict=user_id', 'resolution=merge-duplicates'],
  ])('solo pisa una recuperación anterior si se le dice (%s)', async (sustituye, ruta, prefer) => {
    // Sin decírselo, encontrarse una significa que otro teléfono se adelantó, y
    // su frase ya está anotada en un papel.
    const { rest } = crearRest([]);

    await subirMaterialCuenta({
      rest,
      usuarioId: USUARIO,
      sobresClaves: [SOBRE_CLAVE],
      sobreRecuperacion: SOBRE_RECUPERACION,
      ...(sustituye === undefined ? {} : { sustituyeRecuperacion: sustituye }),
    });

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
    recovery_version: 1,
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

  it.each([
    ['sin ninguna clave', [], true],
    ['con claves', [filaSobre()], false],
    // Confundirla con una nueva le daría otras claves y perdería las suyas.
    ['con claves que no se pueden leer', [filaSobre({ encrypted_key: 'x' })], false],
  ])('sabe si la cuenta está por estrenar: %s', async (_caso, filas, esperado) => {
    const { rest } = crearRest([
      { estado: 200, filas },
      { estado: 200, filas: [] },
    ]);

    expect((await descargarMaterialCuenta({ rest })).porEstrenar).toBe(esperado);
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

describe('sobres de módulos nuevos', () => {
  const subir = (rest: ClienteRest, sobresClaves = [SOBRE_CLAVE]) =>
    subirSobresDeClave({ rest, usuarioId: USUARIO, sobresClaves });

  it('los inserta sin pedir resolver conflictos', async () => {
    const { rest, llamadas } = crearRest([{ estado: 201, filas: [] }]);

    await subir(rest);

    expect(llamadas).toHaveLength(1);
    expect(llamadas[0]?.ruta).toBe('/user_key_envelopes');
    expect(llamadas[0]?.cuerpo).toEqual([
      expect.objectContaining({ user_id: USUARIO, key_id: 'clave-1' }),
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
