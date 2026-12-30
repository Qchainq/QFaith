// Salir, con el SDK de verdad y un servidor de cuentas de mentira.
//
// Lo que se vigila es que la sesión deje de estar aquí **antes** de hablar con nadie, que
// solo se cierre la de este teléfono, y que nada de lo que quedara a medias alcance a quien
// entre después.
import * as AlmacenSeguro from 'expo-secure-store';

import type { SecretoDeAcceso } from '@shared/services/crypto/contrasena';

import { almacenamientoSesionSegura } from '../../supabase/almacenamientoSesion';
import {
  claveDeSesion,
  clienteSupabase,
  soltarClienteSupabase,
} from '../../supabase/clienteSupabase';
import { cerrarSesion, iniciarSesion, sesionActual, tokenAcceso } from '../servicioAutenticacion';

const base64url = (valor: unknown) => Buffer.from(JSON.stringify(valor)).toString('base64url');
const EN_2100 = 4_102_444_800;

/** `vez` distingue una sesión de la que sale al renovarla. */
const sesionDe = (id: string, vez = 1, caduca = EN_2100) => ({
  access_token: [
    base64url({ alg: 'HS256' }),
    base64url({ sub: id, exp: caduca, vez }),
    'firma',
  ].join('.'),
  refresh_token: `renovar-${id}-${vez}`,
  token_type: 'bearer',
  expires_in: 3600,
  expires_at: caduca,
  user: { id, email: `${id}@ejemplo.test`, aud: 'authenticated' },
});

const guardado = (AlmacenSeguro as unknown as { __almacen: Map<string, string> }).__almacen;
const entrar = (id: string) =>
  iniciarSesion({ correo: `${id}@ejemplo.test`, secreto: 'secreto' as SecretoDeAcceso });
const guardar = (sesion: unknown) =>
  almacenamientoSesionSegura.setItem(claveDeSesion(), JSON.stringify(sesion));
const hayGuardada = async () =>
  (await almacenamientoSesionSegura.getItem(claveDeSesion())) !== null;

interface Peticion {
  readonly ruta: string;
  readonly token: string | null;
}
let peticiones: Peticion[];
/** Lo que tarda en contestar cada ruta, o que no hay red. */
let demoras: Record<string, Promise<void> | 'sinRed'>;

const responder = (datos: unknown, estado = 200) =>
  new Response(datos === null ? null : JSON.stringify(datos), {
    status: estado,
    headers: { 'Content-Type': 'application/json' },
  });

beforeEach(() => {
  peticiones = [];
  demoras = {};
  guardado.clear();
  soltarClienteSupabase();
  jest.spyOn(globalThis, 'fetch').mockImplementation(async (entrada, opciones) => {
    const url = new URL(String(entrada));
    const ruta = url.pathname.replace('/auth/v1', '');
    peticiones.push({
      ruta: ruta + url.search,
      token: new Headers(opciones?.headers).get('authorization')?.replace('Bearer ', '') ?? null,
    });
    const demora = demoras[ruta];
    if (demora === 'sinRed') throw new TypeError('Network request failed');
    await demora;
    if (ruta === '/logout') return responder(null, 204);
    if (ruta === '/user') return responder(sesionDe('ana').user);

    const cuerpo = JSON.parse(String(opciones?.body)) as { email?: string; refresh_token?: string };
    if (cuerpo.refresh_token !== undefined) {
      return responder(sesionDe(cuerpo.refresh_token.split('-')[1] ?? '', 2));
    }
    return responder(sesionDe(cuerpo.email?.split('@')[0] ?? ''));
  });
});

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

const salidas = () => peticiones.filter(({ ruta }) => ruta.startsWith('/logout'));

it('solo cierra la de este teléfono, con su propio token', async () => {
  await entrar('ana');
  await cerrarSesion();

  expect(salidas()).toEqual([{ ruta: '/logout?scope=local', token: sesionDe('ana').access_token }]);
  expect(await hayGuardada()).toBe(false);
  await expect(sesionActual()).resolves.toBeNull();
});

it('deja de estar en el teléfono antes de avisar al servidor', async () => {
  await entrar('ana');
  // Ni contesta ni falla: es cuando alguien cierra la aplicación y se va.
  demoras['/logout'] = new Promise(() => undefined);
  jest.useFakeTimers();
  const salida = expect(cerrarSesion()).rejects.toThrow();
  await jest.advanceTimersByTimeAsync(0);

  expect(salidas()).toHaveLength(1);
  expect(await hayGuardada()).toBe(false);

  await jest.advanceTimersByTimeAsync(5_000);
  await salida;
});

it('sin red también se sale, y se dice que el servidor no se ha enterado', async () => {
  await entrar('ana');
  demoras['/logout'] = 'sinRed';

  await expect(cerrarSesion()).rejects.toMatchObject({ categoria: 'conectividad' });
  expect(await hayGuardada()).toBe(false);
});

it('una respuesta que llega tarde no saca a quien ha entrado después', async () => {
  await entrar('ana');
  let contestar: () => void = () => undefined;
  demoras['/logout'] = new Promise((resolver) => (contestar = resolver));
  jest.useFakeTimers();
  const salida = expect(cerrarSesion()).rejects.toThrow();
  await jest.advanceTimersByTimeAsync(5_000);
  await salida;

  await entrar('blas');
  contestar();
  await jest.advanceTimersByTimeAsync(1_000);

  await expect(sesionActual()).resolves.toMatchObject({ id: 'blas' });
  await expect(tokenAcceso()).resolves.toBe(sesionDe('blas').access_token);
});

it('una renovación a medias no vuelve a meter a quien ha salido', async () => {
  await guardar(sesionDe('ana', 1, Math.floor(Date.now() / 1000) + 30));
  let contestar: () => void = () => undefined;
  demoras['/token'] = new Promise((resolver) => (contestar = resolver));
  // A punto de caducar: pedirla la renueva.
  const renovando = clienteSupabase().auth.getSession();
  await new Promise((resolver) => setTimeout(resolver, 5));
  expect(peticiones.map(({ ruta }) => ruta)).toEqual(['/token?grant_type=refresh_token']);

  await cerrarSesion();
  contestar();
  await renovando;

  expect(await hayGuardada()).toBe(false);
  expect(guardado.size).toBe(0);
});

it('un cambio a medias tampoco: el SDK vuelve a guardar la sesión al terminarlo', async () => {
  await entrar('ana');
  let contestar: () => void = () => undefined;
  demoras['/user'] = new Promise((resolver) => (contestar = resolver));
  const cambiando = clienteSupabase().auth.updateUser({ data: { sobre: 'nuevo' } });
  await new Promise((resolver) => setTimeout(resolver, 5));
  expect(peticiones.at(-1)?.ruta).toBe('/user');

  await cerrarSesion();
  await entrar('blas');
  contestar();
  await cambiando;

  await expect(sesionActual()).resolves.toMatchObject({ id: 'blas' });
});

it('con el token caducado lo renueva para poder cerrarla', async () => {
  // Con el caducado el servidor no hace nada, y quien hubiera copiado el de renovar
  // seguiría dentro.
  await guardar(sesionDe('ana', 1, Math.floor(Date.now() / 1000) - 60));

  await cerrarSesion();

  expect(salidas()).toEqual([
    { ruta: '/logout?scope=local', token: sesionDe('ana', 2).access_token },
  ]);
  expect(guardado.size).toBe(0);
});

it('sin nada guardado no llama a nadie', async () => {
  await cerrarSesion();
  expect(peticiones).toEqual([]);
});

it('con algo ilegible guardado, lo quita', async () => {
  await almacenamientoSesionSegura.setItem(claveDeSesion(), 'no es una sesión');
  await cerrarSesion();
  expect(guardado.size).toBe(0);
});

describe('el token', () => {
  it('no se le da a lo que empezó otra persona', async () => {
    await entrar('blas');

    await expect(tokenAcceso('blas')).resolves.toBe(sesionDe('blas').access_token);
    await expect(tokenAcceso('ana')).resolves.toBeNull();
  });
});
