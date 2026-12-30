// El alta del dispositivo tiene que ser idempotente: se ejecuta en cada
// arranque y no puede llenar la tabla de duplicados ni perder el UUID que ya
// tenía asignado.
import * as AlmacenSeguro from 'expo-secure-store';

import {
  asegurarDispositivo,
  esPorEstarRetirado,
  identificadorDeInstalacion,
  olvidarIdentificador,
} from '../repositorioDispositivos';
import { crearClienteRest, type ClienteRest } from '../rest';

const almacenInterno = (AlmacenSeguro as unknown as { __almacen: Map<string, string> }).__almacen;

const USUARIO = '11111111-1111-4111-8111-111111111111';

interface PeticionRegistrada {
  readonly ruta: string;
  readonly prefer: string | undefined;
  readonly cuerpo: Record<string, unknown>;
}

function crearRestFalso(respuesta: { estado: number; filas: unknown[]; codigo?: string }) {
  const peticiones: PeticionRegistrada[] = [];
  const rest = {
    peticion: jest.fn(async (parametros: Record<string, unknown>) => {
      peticiones.push({
        ruta: parametros.ruta as string,
        prefer: parametros.prefer as string | undefined,
        cuerpo: parametros.cuerpo as Record<string, unknown>,
      });
      return { estado: respuesta.estado, filas: respuesta.filas, codigo: respuesta.codigo ?? null };
    }),
    comoError: jest.fn(() => new Error('fallo del servidor')),
  } as unknown as ClienteRest;
  return { rest, peticiones };
}

beforeEach(() => {
  almacenInterno.clear();
});

describe('identificador de instalación', () => {
  it('se genera una vez y se conserva', async () => {
    const primero = await identificadorDeInstalacion();
    const segundo = await identificadorDeInstalacion();

    expect(primero).toMatch(/^[0-9a-f-]{36}$/);
    expect(segundo).toBe(primero);
  });

  it('no procede de ningún identificador del sistema: dos instalaciones difieren', async () => {
    const primero = await identificadorDeInstalacion();
    almacenInterno.clear(); // Equivale a desinstalar y volver a instalar.
    const trasReinstalar = await identificadorDeInstalacion();

    expect(trasReinstalar).not.toBe(primero);
  });

  it('dos preguntas a la vez dan el mismo', async () => {
    const [uno, otro] = await Promise.all([
      identificadorDeInstalacion(),
      identificadorDeInstalacion(),
    ]);

    expect(otro).toBe(uno);
  });
});

/**
 * Un almacén que se porta como el de iOS: cada cosa con su protección, y escribir encima de
 * algo que ya existe **no** la cambia.
 */
describe('el identificador no viaja en la copia de seguridad del teléfono', () => {
  const CLAVE = 'qfaith.identificador_dispositivo';
  type Llavero = Map<string, { readonly valor: string; readonly soloAqui: boolean }>;
  let llavero: Llavero;
  let fotos: Llavero[];

  beforeEach(() => {
    llavero = new Map();
    fotos = [];
    const falso = AlmacenSeguro as jest.Mocked<typeof AlmacenSeguro>;
    falso.getItemAsync.mockImplementation(async (clave) => llavero.get(clave)?.valor ?? null);
    falso.setItemAsync.mockImplementation(async (clave, valor, opciones) => {
      const soloAqui =
        llavero.get(clave)?.soloAqui ??
        opciones?.keychainAccessible === AlmacenSeguro.WHEN_UNLOCKED_THIS_DEVICE_ONLY;
      llavero.set(clave, { valor, soloAqui });
      fotos.push(new Map(llavero));
    });
    falso.deleteItemAsync.mockImplementation(async (clave) => {
      llavero.delete(clave);
      fotos.push(new Map(llavero));
    });
  });

  afterEach(() => {
    const falso = AlmacenSeguro as jest.Mocked<typeof AlmacenSeguro>;
    falso.getItemAsync.mockImplementation(async (clave) => almacenInterno.get(clave) ?? null);
    falso.setItemAsync.mockImplementation(async (clave, valor) => {
      almacenInterno.set(clave, valor);
    });
    falso.deleteItemAsync.mockImplementation(async (clave) => {
      almacenInterno.delete(clave);
    });
  });

  /** Lo que llega a un teléfono nuevo restaurado de la copia de este. */
  const enOtroTelefono = (deEste: Llavero): Llavero =>
    new Map([...deEste].filter(([, { soloAqui }]) => !soloAqui));

  it('el que se genera ahora se queda aquí: el teléfono nuevo estrena el suyo', async () => {
    const deEste = await identificadorDeInstalacion();

    llavero = enOtroTelefono(llavero);
    expect(llavero.size).toBe(0);
    expect(await identificadorDeInstalacion()).not.toBe(deEste);
  });

  it('el de una versión anterior es el mismo y deja de viajar, una sola vez', async () => {
    llavero.set(CLAVE, { valor: 'el-de-siempre', soloAqui: false });

    await expect(identificadorDeInstalacion()).resolves.toBe('el-de-siempre');
    expect(enOtroTelefono(llavero).size).toBe(0);
    expect([...llavero.keys()].sort()).toEqual([CLAVE, `${CLAVE}.solo_aqui`]);

    fotos = [];
    await expect(identificadorDeInstalacion()).resolves.toBe('el-de-siempre');
    expect(fotos).toEqual([]);
  });

  it('si la aplicación se cierra a mitad, sigue siendo el mismo teléfono', async () => {
    llavero.set(CLAVE, { valor: 'el-de-siempre', soloAqui: false });
    await identificadorDeInstalacion();
    const momentos = [...fotos];
    expect(momentos).toHaveLength(5);

    for (const momento of momentos) {
      llavero = new Map(momento);
      await expect(identificadorDeInstalacion()).resolves.toBe('el-de-siempre');
      expect(enOtroTelefono(llavero).size).toBe(0);
    }
  });

  it('olvidarlo no deja nada, tampoco lo que quedara a mitad', async () => {
    llavero.set(CLAVE, { valor: 'el-de-siempre', soloAqui: false });
    await identificadorDeInstalacion();
    const momentos = [...fotos];

    for (const momento of momentos) {
      llavero = new Map(momento);
      await olvidarIdentificador();
      expect(llavero.size).toBe(0);
    }
    expect(await identificadorDeInstalacion()).not.toBe('el-de-siempre');
  });
});

describe('dispositivo retirado', () => {
  it('lo dice al anunciarse', async () => {
    const { rest, peticiones } = crearRestFalso({
      estado: 200,
      filas: [{ id: 'uuid', status: 'revoked' }],
    });

    await expect(
      asegurarDispositivo({
        rest,
        usuarioId: USUARIO,
        identificadorPublico: 'instalacion-a',
        plataforma: 'ios',
      }),
    ).resolves.toEqual({ id: 'uuid', retirado: true });
    expect(peticiones[0]?.ruta).toContain('select=id,status');
  });

  it('para volver estrena identificador', async () => {
    const deAntes = await identificadorDeInstalacion();
    await olvidarIdentificador();

    expect(await identificadorDeInstalacion()).not.toBe(deAntes);
  });

  it('se distingue de cualquier otro rechazo del servidor', async () => {
    const con = async (estado: number, code: string) => {
      const rest = crearClienteRest({
        url: 'https://ejemplo.invalid',
        claveAnonima: 'publica',
        proveerToken: async () => 'token',
        transporte: (async () =>
          new Response(JSON.stringify({ code }), { status: estado })) as typeof fetch,
      });
      const respuesta = await rest.peticion({ metodo: 'GET', ruta: '/journal_entries' });
      return esPorEstarRetirado(rest.comoError(respuesta, 'leer:journal_entries'));
    };

    await expect(con(401, 'PT401')).resolves.toBe(true);
    // Un reloj desajustado da un 401, y no es motivo para borrar nada.
    await expect(con(401, 'PGRST303')).resolves.toBe(false);
    await expect(con(403, '42501')).resolves.toBe(false);
    expect(esPorEstarRetirado(new Error('PT401'))).toBe(false);
  });
});

describe('alta del dispositivo', () => {
  it('devuelve el UUID que asigna el servidor', async () => {
    const { rest } = crearRestFalso({ estado: 201, filas: [{ id: 'uuid-del-servidor' }] });

    await expect(
      asegurarDispositivo({
        rest,
        usuarioId: USUARIO,
        identificadorPublico: 'instalacion-a',
        plataforma: 'ios',
      }),
    ).resolves.toEqual({ id: 'uuid-del-servidor', retirado: false });
  });

  it('se apoya en la restricción única para no duplicar', async () => {
    const { rest, peticiones } = crearRestFalso({ estado: 200, filas: [{ id: 'uuid' }] });

    await asegurarDispositivo({
      rest,
      usuarioId: USUARIO,
      identificadorPublico: 'instalacion-a',
      plataforma: 'android',
      nombre: 'Teléfono de prueba',
    });

    expect(peticiones[0]?.ruta).toContain('on_conflict=user_id,device_public_id');
    expect(peticiones[0]?.prefer).toContain('resolution=merge-duplicates');
  });

  it('no envía nada que sirva para rastrear a la persona', async () => {
    const { rest, peticiones } = crearRestFalso({ estado: 201, filas: [{ id: 'uuid' }] });

    await asegurarDispositivo({
      rest,
      usuarioId: USUARIO,
      identificadorPublico: 'instalacion-a',
      plataforma: 'ios',
    });

    // Solo lo imprescindible para que el usuario reconozca el dispositivo y
    // pueda revocarlo. Nada de identificadores publicitarios.
    expect(Object.keys(peticiones[0]?.cuerpo ?? {}).sort()).toEqual([
      'device_public_id',
      'last_seen_at',
      'platform',
      'user_id',
    ]);
  });

  it('falla si el servidor rechaza el alta', async () => {
    const { rest } = crearRestFalso({ estado: 403, filas: [], codigo: '42501' });

    await expect(
      asegurarDispositivo({
        rest,
        usuarioId: USUARIO,
        identificadorPublico: 'instalacion-a',
        plataforma: 'ios',
      }),
    ).rejects.toThrow();
  });

  it('falla si el servidor responde sin fila: sin UUID no se puede sincronizar', async () => {
    const { rest } = crearRestFalso({ estado: 201, filas: [] });

    await expect(
      asegurarDispositivo({
        rest,
        usuarioId: USUARIO,
        identificadorPublico: 'instalacion-a',
        plataforma: 'ios',
      }),
    ).rejects.toThrow();
  });
});
