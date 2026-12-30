// Cambiar la contraseña estando dentro, con el SDK de verdad.
//
// Lo delicado es la respuesta que se pierde: el servidor puede haberla cambiado o
// no, y decir lo que no es deja a la persona probando contraseñas a ciegas.
import * as AlmacenSeguro from 'expo-secure-store';

import type { SecretoDeAcceso } from '@shared/services/crypto/contrasena';

import { soltarClienteSupabase } from '../../supabase/clienteSupabase';
import {
  cambiarContrasena,
  iniciarSesion,
  marcaDeLaContrasena,
  tokenAcceso,
} from '../servicioAutenticacion';

const CORREO = 'persona@ejemplo.test';
const secreto = (valor: string) => valor as SecretoDeAcceso;
const DATOS = { actual: secreto('Q1.actual'), nueva: secreto('Q1.nueva'), marca: 'nonce-nuevo' };

const base64url = (valor: unknown) => Buffer.from(JSON.stringify(valor)).toString('base64url');
const TOKEN = `${base64url({ alg: 'HS256' })}.${base64url({ sub: 'u', exp: 4_102_444_800 })}.firma`;

interface Peticion {
  readonly que: string;
  readonly cuerpo: Record<string, unknown>;
}
type Fallo = 'sinRed' | { readonly estado: number; readonly codigo?: string };

let peticiones: Peticion[];
let marca: unknown;
let fallos: Record<string, Fallo>;
/** Si el cambio llega aunque la respuesta falle. */
let llega: boolean;

const usuario = () => ({
  id: '11111111-1111-4111-8111-111111111111',
  email: CORREO,
  aud: 'authenticated',
  user_metadata: marca === undefined ? {} : { sobre: marca },
});

const servidor: typeof fetch = async (entrada, opciones) => {
  const que = `${opciones?.method ?? 'GET'} ${new URL(String(entrada)).pathname.replace('/auth/v1', '')}`;
  const cuerpo = typeof opciones?.body === 'string' ? JSON.parse(opciones.body) : {};
  peticiones.push({ que, cuerpo });
  const fallo = fallos[que];
  if (que === 'PUT /user' && (fallo === undefined || llega)) marca = cuerpo.data.sobre;
  if (fallo === 'sinRed') throw new TypeError('Network request failed');
  const datos =
    fallo !== undefined
      ? { error_code: fallo.codigo, msg: `falla ${CORREO} ${DATOS.nueva}` }
      : que === 'POST /token'
        ? {
            access_token: TOKEN,
            refresh_token: 'renovar',
            token_type: 'bearer',
            expires_in: 3600,
            user: usuario(),
          }
        : usuario();
  return new Response(JSON.stringify(datos), {
    status: fallo?.estado ?? 200,
    headers: { 'Content-Type': 'application/json', 'x-supabase-api-version': '2024-01-01' },
  });
};

beforeEach(async () => {
  peticiones = [];
  marca = 'nonce-de-antes';
  fallos = {};
  llega = false;
  (AlmacenSeguro as unknown as { __almacen: Map<string, string> }).__almacen.clear();
  jest.spyOn(globalThis, 'fetch').mockImplementation(servidor);
  await iniciarSesion({ correo: CORREO, secreto: DATOS.actual });
  peticiones = [];
});
afterEach(() => {
  soltarClienteSupabase();
  jest.restoreAllMocks();
});

const loPedido = () => peticiones.map(({ que }) => que);

it('manda la nueva y la marca en la misma petición, y se sigue dentro', async () => {
  await expect(cambiarContrasena(DATOS)).resolves.toBe('cambiada');

  expect(loPedido()).toEqual(['PUT /user']);
  expect(peticiones[0]?.cuerpo).toMatchObject({
    password: DATOS.nueva,
    current_password: DATOS.actual,
    data: { sobre: 'nonce-nuevo' },
  });
  await expect(tokenAcceso()).resolves.toBe(TOKEN);
  await expect(marcaDeLaContrasena()).resolves.toBe('nonce-nuevo');
});

const SIN_RESPUESTA: readonly Fallo[] = ['sinRed', { estado: 500 }, { estado: 504 }];

it.each(SIN_RESPUESTA)('si se pierde la respuesta (%j) y sí llegó, cuenta', async (fallo) => {
  fallos['PUT /user'] = fallo;
  llega = true;

  await expect(cambiarContrasena(DATOS)).resolves.toBe('cambiada');
});

it.each(SIN_RESPUESTA)('si se pierde (%j) y no llegó, es un fallo', async (fallo) => {
  fallos['PUT /user'] = fallo;

  await expect(cambiarContrasena(DATOS)).rejects.toMatchObject({
    claveMensaje: fallo === 'sinRed' ? 'errores.cuenta.sinConexion' : 'errores.servidor',
  });
});

it.each([true, false])('si tampoco se puede preguntar, no se inventa (llegó: %s)', async (si) => {
  fallos = { 'PUT /user': 'sinRed', 'GET /user': 'sinRed' };
  llega = si;

  await expect(cambiarContrasena(DATOS)).resolves.toBe('noSeSabe');
});

it.each([
  [{ estado: 422, codigo: 'weak_password' }, 'errores.cuenta.contrasenaDebil'],
  [{ estado: 429, codigo: 'over_request_rate_limit' }, 'errores.cuenta.demasiadosIntentos'],
  [{ estado: 400, codigo: 'current_password_mismatch' }, 'errores.generico'],
])('si la rechaza (%j) no hay nada que averiguar', async (fallo, claveMensaje) => {
  fallos['PUT /user'] = fallo;

  const error = await cambiarContrasena(DATOS).catch((causa: unknown) => causa);

  expect(error).toMatchObject({ claveMensaje });
  expect(loPedido()).toEqual(['PUT /user']);
  expect(JSON.stringify(error) + String(error)).not.toMatch(/persona@|Q1\./);
});

describe('la primera, de quien ha entrado con Google o con Apple', () => {
  const PRIMERA = { ...DATOS, actual: null };

  it('no manda ninguna de antes', async () => {
    await expect(cambiarContrasena(PRIMERA)).resolves.toBe('cambiada');
    expect(peticiones[0]?.cuerpo).toMatchObject({ password: DATOS.nueva });
    expect(peticiones[0]?.cuerpo).not.toHaveProperty('current_password');
  });

  it('si ya la puso un intento que se cortó, está hecho', async () => {
    fallos['PUT /user'] = { estado: 422, codigo: 'same_password' };
    await expect(cambiarContrasena(PRIMERA)).resolves.toBe('cambiada');
    // Quien la cambia estando dentro sí quiere saberlo.
    await expect(cambiarContrasena(DATOS)).rejects.toBeTruthy();
  });
});

it('una cuenta que nunca la ha cambiado aquí no tiene marca', async () => {
  marca = undefined;
  await expect(marcaDeLaContrasena()).resolves.toBeNull();
  marca = 7;
  await expect(marcaDeLaContrasena()).resolves.toBeNull();
});
