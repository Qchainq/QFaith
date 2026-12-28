// Cambiar el correo estando dentro, con el SDK de verdad.
//
// Lo delicado es lo mismo que al cambiar la contraseña: cuando se pierde la
// respuesta, el correo puede ser ya otro. Decir que el código no vale dejaría a la
// persona probando a entrar con el que ya no es.
import * as AlmacenSeguro from 'expo-secure-store';

import type { SecretoDeAcceso } from '@shared/services/crypto/contrasena';

import { reiniciarClienteSupabase } from '../../supabase/clienteSupabase';
import {
  confirmarCambioDeCorreo,
  cuentaEnVigor,
  iniciarSesion,
  pedirCambioDeCorreo,
  tokenAcceso,
} from '../servicioAutenticacion';

const ACTUAL = 'persona@ejemplo.test';
const NUEVO = 'otra@ejemplo.test';
const CODIGO = '123456';

const base64url = (valor: unknown) => Buffer.from(JSON.stringify(valor)).toString('base64url');
const token = (sesion: string) =>
  `${base64url({ alg: 'HS256' })}.${base64url({ sub: 'u', exp: 4_102_444_800, sesion })}.firma`;

interface Peticion {
  readonly que: string;
  readonly cuerpo: Record<string, unknown>;
}
type Fallo = 'sinRed' | { readonly estado: number; readonly codigo?: string };

let peticiones: Peticion[];
let correo: string;
let fallos: Record<string, Fallo>;
/** Si se hace aunque la respuesta falle. */
let llega: boolean;
let comprueba: boolean;
let dosCodigos: boolean;

const usuario = () => ({
  id: '11111111-1111-4111-8111-111111111111',
  email: correo,
  aud: 'authenticated',
  user_metadata: { sobre: 'marca' },
});
const sesion = (cual: string) => ({
  access_token: token(cual),
  refresh_token: 'renovar',
  token_type: 'bearer',
  expires_in: 3600,
  user: usuario(),
});

const servidor: typeof fetch = async (entrada, opciones) => {
  const que = `${opciones?.method ?? 'GET'} ${new URL(String(entrada)).pathname.replace('/auth/v1', '')}`;
  const cuerpo = typeof opciones?.body === 'string' ? JSON.parse(opciones.body) : {};
  peticiones.push({ que, cuerpo });
  const fallo = fallos[que];
  if (fallo === undefined || llega) {
    if (que === 'PUT /user' && !comprueba) correo = cuerpo.email;
    if (que === 'POST /verify' && !dosCodigos) correo = NUEVO;
  }
  if (fallo === 'sinRed') throw new TypeError('Network request failed');
  const datos =
    fallo !== undefined
      ? { error_code: fallo.codigo, msg: `falla ${ACTUAL} ${NUEVO} ${CODIGO}` }
      : que === 'POST /token'
        ? sesion('primera')
        : que === 'POST /verify'
          ? dosCodigos
            ? { msg: 'Confirmation link accepted. Please proceed to confirm the other', code: 200 }
            : sesion('segunda')
          : usuario();
  return new Response(JSON.stringify(datos), {
    status: fallo === undefined ? 200 : fallo.estado,
    headers: { 'Content-Type': 'application/json', 'x-supabase-api-version': '2024-01-01' },
  });
};

beforeEach(async () => {
  peticiones = [];
  correo = ACTUAL;
  fallos = {};
  llega = false;
  comprueba = true;
  dosCodigos = false;
  (AlmacenSeguro as unknown as { __almacen: Map<string, string> }).__almacen.clear();
  jest.spyOn(globalThis, 'fetch').mockImplementation(servidor);
  await iniciarSesion({ correo: ACTUAL, secreto: 'Q1.actual' as SecretoDeAcceso });
  peticiones = [];
});
afterEach(() => {
  reiniciarClienteSupabase();
  jest.restoreAllMocks();
});

const confirmar = () => confirmarCambioDeCorreo({ direccion: NUEVO, codigo: CODIGO, nuevo: NUEVO });
const SIN_RESPUESTA: readonly Fallo[] = ['sinRed', { estado: 500 }, { estado: 504 }];

describe('pedirlo', () => {
  it('manda solo el correo nuevo, y queda por confirmar', async () => {
    await expect(pedirCambioDeCorreo(NUEVO)).resolves.toBe('porConfirmar');

    expect(peticiones.map(({ que }) => que)).toEqual(['PUT /user']);
    expect(peticiones[0]?.cuerpo).toMatchObject({ email: NUEVO });
    expect(peticiones[0]?.cuerpo).not.toHaveProperty('password');
  });

  it('si el proyecto no comprueba los correos, ya está', async () => {
    comprueba = false;
    await expect(pedirCambioDeCorreo(NUEVO)).resolves.toBe('confirmado');
  });

  it('si además se pierde la respuesta, también', async () => {
    comprueba = false;
    llega = true;
    fallos['PUT /user'] = 'sinRed';
    await expect(pedirCambioDeCorreo(NUEVO)).resolves.toBe('confirmado');
  });

  it.each(SIN_RESPUESTA)('si se pierde (%j) y no se sabe, es un fallo', async (fallo) => {
    fallos['PUT /user'] = fallo;
    await expect(pedirCambioDeCorreo(NUEVO)).rejects.toMatchObject({
      claveMensaje: fallo === 'sinRed' ? 'errores.cuenta.sinConexion' : 'errores.servidor',
    });
  });

  it.each([
    [{ estado: 422, codigo: 'email_exists' }, 'errores.cuenta.correoYaRegistrado'],
    [{ estado: 400, codigo: 'email_address_invalid' }, 'autenticacion.correoInvalido'],
    [{ estado: 429, codigo: 'over_email_send_rate_limit' }, 'errores.cuenta.demasiadosIntentos'],
    [{ estado: 422, codigo: 'otra_cosa' }, 'errores.generico'],
  ])('si lo rechaza (%j) dice por qué, sin contar de quién habla', async (fallo, claveMensaje) => {
    fallos['PUT /user'] = fallo;
    const error = await pedirCambioDeCorreo(NUEVO).catch((causa: unknown) => causa);

    expect(error).toMatchObject({ claveMensaje });
    expect(peticiones).toHaveLength(1);
    expect(JSON.stringify(error) + String(error)).not.toMatch(/@ejemplo/);
  });
});

describe('confirmarlo', () => {
  it('canjea el código de esa dirección y sigue con la sesión que le dan', async () => {
    await expect(confirmar()).resolves.toBe('confirmado');

    expect(peticiones.map(({ que }) => que)).toEqual(['POST /verify']);
    expect(peticiones[0]?.cuerpo).toMatchObject({
      email: NUEVO,
      token: CODIGO,
      type: 'email_change',
    });
    await expect(tokenAcceso()).resolves.toBe(token('segunda'));
    await expect(cuentaEnVigor()).resolves.toEqual({ correo: NUEVO, marca: 'marca' });
  });

  it('si el proyecto pide los dos, dice que falta el otro y sigue dentro', async () => {
    dosCodigos = true;
    await expect(confirmar()).resolves.toBe('faltaElOtro');
    await expect(tokenAcceso()).resolves.toBe(token('primera'));
  });

  it.each(SIN_RESPUESTA)('si se pierde la respuesta (%j) y sí llegó, cuenta', async (fallo) => {
    fallos['POST /verify'] = fallo;
    llega = true;
    await expect(confirmar()).resolves.toBe('confirmado');
  });

  it('el mismo código otra vez, ya gastado, no es un fallo si sirvió', async () => {
    correo = NUEVO;
    fallos['POST /verify'] = { estado: 403, codigo: 'otp_expired' };
    await expect(confirmar()).resolves.toBe('confirmado');
  });

  it.each([
    [{ estado: 403, codigo: 'otp_expired' }, 'errores.cuenta.codigoNoValido'],
    ['sinRed' as const, 'errores.cuenta.sinConexion'],
  ])('si no vale o no llega (%j), lo dice', async (fallo, claveMensaje) => {
    fallos = { 'POST /verify': fallo, ...(fallo === 'sinRed' ? { 'GET /user': 'sinRed' } : {}) };
    const error = await confirmar().catch((causa: unknown) => causa);

    expect(error).toMatchObject({ claveMensaje });
    expect(JSON.stringify(error) + String(error)).not.toMatch(/@ejemplo|123456/);
  });
});
