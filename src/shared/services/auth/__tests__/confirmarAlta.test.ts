// Con el SDK de verdad y un servidor de cuentas de mentira, como en recuperarContrasena.
//
// Confirmar el correo abre una sesión completa, y no puede quedar guardada: a la cuenta se
// entra después, por el camino de siempre.
import * as AlmacenSeguro from 'expo-secure-store';

import type { SecretoDeAcceso } from '@shared/services/crypto/contrasena';

import { confirmarAlta, pedirOtroCodigoDeAlta, sesionActual } from '../servicioAutenticacion';

const CORREO = 'persona@ejemplo.test';
const SECRETO = 'Q1.secreto-derivado' as SecretoDeAcceso;
const USUARIO = { id: '11111111-1111-4111-8111-111111111111', email: CORREO, aud: 'authenticated' };

const base64url = (valor: unknown) => Buffer.from(JSON.stringify(valor)).toString('base64url');
const TOKEN = [
  base64url({ alg: 'HS256', typ: 'JWT' }),
  base64url({ sub: USUARIO.id, exp: 4_102_444_800 }),
  'firma',
].join('.');
const SESION = {
  access_token: TOKEN,
  refresh_token: 'renovar',
  token_type: 'bearer',
  expires_in: 3600,
  user: USUARIO,
};

interface Peticion {
  readonly que: string;
  readonly cuerpo: Record<string, unknown>;
  readonly autorizacion: string | null;
}

let peticiones: Peticion[];
/** Respuestas que no son las de siempre, por ruta. Se gastan al usarlas. */
let fallos: Record<string, { estado: number; codigo?: string } | 'sinRed'>;

const servidor: typeof fetch = async (entrada, opciones) => {
  const url = new URL(String(entrada));
  const ruta = url.pathname.replace('/auth/v1', '');
  peticiones.push({
    que: `${opciones?.method ?? 'GET'} ${ruta}${url.search}`,
    cuerpo: typeof opciones?.body === 'string' ? JSON.parse(opciones.body) : {},
    autorizacion: new Headers(opciones?.headers).get('authorization'),
  });
  const fallo = fallos[ruta];
  delete fallos[ruta];
  if (fallo === 'sinRed') throw new TypeError('Network request failed');
  if (fallo !== undefined) {
    return new Response(JSON.stringify({ error_code: fallo.codigo, msg: `falla ${CORREO}` }), {
      status: fallo.estado,
      headers: { 'Content-Type': 'application/json', 'x-supabase-api-version': '2024-01-01' },
    });
  }
  const datos = ruta === '/verify' ? SESION : ruta === '/user' ? USUARIO : {};
  return new Response(JSON.stringify(datos), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
};

const guardado = (AlmacenSeguro as unknown as { __almacen: Map<string, string> }).__almacen;
const loQueSePidio = () => peticiones.map(({ que }) => que);

beforeEach(() => {
  peticiones = [];
  fallos = {};
  guardado.clear();
  jest.spyOn(globalThis, 'fetch').mockImplementation(servidor);
});

afterEach(() => jest.restoreAllMocks());

describe('confirmar el correo con el código', () => {
  const canjear = () => confirmarAlta({ correo: CORREO, codigo: '123456' });
  const confirmar = async () => (await canjear()).ponerContrasena(SECRETO);

  it('lo canjea y cierra solo la sesión que abre', async () => {
    fallos['/user'] = { estado: 422, codigo: 'same_password' };

    await confirmar();

    expect(loQueSePidio()).toEqual(['POST /verify', 'PUT /user', 'POST /logout?scope=local']);
    expect(peticiones[0]?.cuerpo).toMatchObject({ email: CORREO, token: '123456', type: 'email' });
    expect(peticiones[2]?.autorizacion).toBe(`Bearer ${TOKEN}`);
  });

  it('pone la contraseña de quien tiene el código, con otra marca', async () => {
    // El servidor se queda con la del primer alta, que pudo ponerla otra persona.
    await confirmar();

    expect(peticiones[1]).toMatchObject({
      cuerpo: {
        password: SECRETO,
        // Por si el proyecto la pide: así ve que es la misma en vez de rechazarla.
        current_password: SECRETO,
        data: { sobre: expect.stringMatching(/^.{32}$/) },
      },
      autorizacion: `Bearer ${TOKEN}`,
    });
  });

  it('no deja a nadie dentro ni guarda nada en el teléfono, tampoco a medias', async () => {
    const alta = await canjear();
    fallos['/user'] = 'sinRed';
    await alta.ponerContrasena(SECRETO).catch(() => undefined);

    expect([...guardado.keys()]).toEqual([]);
    await expect(sesionActual()).resolves.toBeNull();

    await alta.ponerContrasena(SECRETO);
    expect([...guardado.keys()]).toEqual([]);
    await expect(sesionActual()).resolves.toBeNull();
  });

  it.each([
    [{ estado: 403, codigo: 'otp_expired' }, 'errores.cuenta.codigoNoValido'],
    ['sinRed' as const, 'errores.cuenta.sinConexion'],
    [{ estado: 429, codigo: 'over_request_rate_limit' }, 'errores.cuenta.demasiadosIntentos'],
    // Nunca «tu sesión ha caducado»: quien está aquí no tiene ninguna.
    [{ estado: 400, codigo: 'algo_nuevo' }, 'errores.generico'],
  ])(
    'si no se puede canjear (%j) se dice, sin el correo, y no se toca nada',
    async (fallo, clave) => {
      fallos['/verify'] = fallo;

      const error = await canjear().catch((causa: unknown) => causa);

      expect(error).toMatchObject({ claveMensaje: clave });
      expect(JSON.stringify(error) + String(error)).not.toContain(CORREO);
      expect(loQueSePidio()).toEqual(['POST /verify']);
    },
  );

  it.each([
    ['sinRed' as const, 'errores.cuenta.sinConexion'],
    [{ estado: 500, codigo: 'unexpected_failure' }, 'errores.servidor'],
    [{ estado: 429, codigo: 'over_request_rate_limit' }, 'errores.cuenta.demasiadosIntentos'],
    // Sin código que diga por qué, sigue sin ser un no.
    [{ estado: 408 }, 'errores.generico'],
  ])(
    'si no se sabe si ha llegado la contraseña (%j) se repite, sin canjear nada otra vez',
    async (fallo, claveMensaje) => {
      const alta = await canjear();
      fallos['/user'] = fallo;
      await expect(alta.ponerContrasena(SECRETO)).rejects.toMatchObject({ claveMensaje });

      await expect(alta.ponerContrasena(SECRETO)).resolves.toBeUndefined();

      expect(loQueSePidio()).toEqual([
        'POST /verify',
        'PUT /user',
        'PUT /user',
        'POST /logout?scope=local',
      ]);
    },
  );

  it.each([
    { estado: 400, codigo: 'current_password_mismatch' },
    { estado: 422, codigo: 'weak_password' },
    // La sesión se cerró en otro sitio.
    { estado: 403, codigo: 'session_not_found' },
  ])('si el servidor la rechaza de verdad (%j), solo queda elegir otra', async (fallo) => {
    const alta = await canjear();
    fallos['/user'] = fallo;

    const error = await alta.ponerContrasena(SECRETO).catch((causa: unknown) => causa);

    expect(error).toMatchObject({ claveMensaje: 'autenticacion.confirmarCorreo.faltaContrasena' });
    expect(JSON.stringify(error) + String(error)).not.toContain(CORREO);
  });

  it('dejarlo a medias cierra la sesión, y si no hay red no es un error', async () => {
    await (await canjear()).cerrar();
    expect(loQueSePidio()).toEqual(['POST /verify', 'POST /logout?scope=local']);

    fallos['/logout'] = 'sinRed';
    await expect((await canjear()).cerrar()).resolves.toBeUndefined();
    fallos['/logout'] = 'sinRed';
    await expect(confirmar()).resolves.toBeUndefined();
  });
});

describe('pedir otro código', () => {
  it('lo pide para ese correo y sin dirección a la que volver', async () => {
    await pedirOtroCodigoDeAlta(CORREO);

    expect(loQueSePidio()).toEqual(['POST /resend']);
    expect(peticiones[0]?.cuerpo).toMatchObject({ email: CORREO, type: 'signup' });
  });

  it('pedirlo dos veces seguidas no delata que la cuenta existe', async () => {
    // El servidor solo lo limita si la hay sin confirmar. Y el código anterior sirve.
    fallos['/resend'] = { estado: 429, codigo: 'over_email_send_rate_limit' };

    await expect(pedirOtroCodigoDeAlta(CORREO)).resolves.toBeUndefined();
  });

  it.each([
    ['sinRed' as const, 'errores.cuenta.sinConexion'],
    [{ estado: 500, codigo: 'unexpected_failure' }, 'errores.servidor'],
    [{ estado: 400, codigo: 'email_address_not_authorized' }, 'errores.cuenta.correoNoEnviado'],
  ])('un fallo %j se explica sin llevar dentro el correo', async (fallo, claveMensaje) => {
    fallos['/resend'] = fallo;

    const error = await pedirOtroCodigoDeAlta(CORREO).catch((causa: unknown) => causa);

    expect(error).toMatchObject({ claveMensaje });
    expect(JSON.stringify(error) + String(error)).not.toContain(CORREO);
  });
});
