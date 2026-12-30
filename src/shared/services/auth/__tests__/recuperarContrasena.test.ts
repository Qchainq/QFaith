// Con el SDK de verdad y un servidor de cuentas de mentira.
//
// Aquí lo que importa no son nuestras funciones sino lo que hace la biblioteca
// al canjear un código: abre una sesión completa. Un doble del SDK diría que no
// se guarda en ningún sitio porque se lo habríamos dicho nosotros.
import * as AlmacenSeguro from 'expo-secure-store';

import type { SecretoDeAcceso } from '@shared/services/crypto/contrasena';

import {
  canjearCodigoDeRecuperacion,
  pedirCodigoDeRecuperacion,
  sesionActual,
} from '../servicioAutenticacion';

const CORREO = 'persona@ejemplo.test';
const USUARIO = { id: '11111111-1111-4111-8111-111111111111', email: CORREO, aud: 'authenticated' };

const secreto = (valor: string) => valor as SecretoDeAcceso;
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
  readonly metodo: string;
  readonly ruta: string;
  readonly cuerpo: Record<string, unknown>;
  readonly autorizacion: string | null;
}

let peticiones: Peticion[];
/** Respuestas que no son las de siempre, por ruta. Se gastan al usarlas. */
let fallos: Record<string, { estado: number; codigo?: string } | 'sinRed'>;

const servidor: typeof fetch = async (entrada, opciones) => {
  const url = new URL(String(entrada));
  const ruta = url.pathname.replace('/auth/v1', '') + url.search;
  const cuerpo = typeof opciones?.body === 'string' ? JSON.parse(opciones.body) : {};
  peticiones.push({
    metodo: opciones?.method ?? 'GET',
    ruta,
    cuerpo,
    autorizacion: new Headers(opciones?.headers).get('authorization'),
  });
  const fallo = fallos[url.pathname.replace('/auth/v1', '')];
  delete fallos[url.pathname.replace('/auth/v1', '')];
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

beforeEach(() => {
  peticiones = [];
  fallos = {};
  guardado.clear();
  jest.spyOn(globalThis, 'fetch').mockImplementation(servidor);
});

afterEach(() => jest.restoreAllMocks());

describe('pedir el código', () => {
  it('lo pide para ese correo y sin dirección a la que volver', async () => {
    await pedirCodigoDeRecuperacion(CORREO);

    expect(peticiones).toHaveLength(1);
    expect(peticiones[0]).toMatchObject({ metodo: 'POST', cuerpo: { email: CORREO } });
    expect(peticiones[0]?.ruta).toBe('/recover');
  });

  it('pedirlo dos veces seguidas no delata que la cuenta existe', async () => {
    // El servidor solo lo limita si hay cuenta. Y el código anterior sirve.
    fallos['/recover'] = { estado: 429, codigo: 'over_email_send_rate_limit' };

    await expect(pedirCodigoDeRecuperacion(CORREO)).resolves.toBeUndefined();
  });

  it.each([
    ['sinRed' as const, 'errores.cuenta.sinConexion'],
    [{ estado: 500, codigo: 'unexpected_failure' }, 'errores.servidor'],
    [{ estado: 400, codigo: 'email_address_not_authorized' }, 'errores.cuenta.correoNoEnviado'],
    [{ estado: 429, codigo: 'over_request_rate_limit' }, 'errores.cuenta.demasiadosIntentos'],
    // Nunca «tu sesión ha caducado»: quien está aquí no tiene ninguna.
    [{ estado: 400, codigo: 'algo_nuevo' }, 'errores.generico'],
  ])('un fallo %j se explica sin llevar dentro el correo', async (fallo, claveMensaje) => {
    fallos['/recover'] = fallo;

    const error = await pedirCodigoDeRecuperacion(CORREO).catch((causa: unknown) => causa);

    expect(error).toMatchObject({ claveMensaje });
    expect(JSON.stringify(error) + String(error)).not.toContain(CORREO);
  });
});

describe('cambiar la contraseña con el código', () => {
  const canjear = () => canjearCodigoDeRecuperacion({ correo: CORREO, codigo: '123456' });

  it('canjea, cambia y cierra todas las sesiones', async () => {
    await (await canjear()).cambiarContrasena(secreto('una-nueva-larga'));

    expect(peticiones.map(({ metodo, ruta }) => `${metodo} ${ruta}`)).toEqual([
      'POST /verify',
      'PUT /user',
      'POST /logout?scope=global',
    ]);
    expect(peticiones[0]?.cuerpo).toMatchObject({
      email: CORREO,
      token: '123456',
      type: 'recovery',
    });
    expect(peticiones[1]?.cuerpo).toMatchObject({ password: 'una-nueva-larga' });
    expect(peticiones[1]?.autorizacion).toBe(`Bearer ${TOKEN}`);
  });

  it('deja otra marca: así saben los demás teléfonos que la contraseña ya no es la misma', async () => {
    await (await canjear()).cambiarContrasena(secreto('una-nueva-larga'));
    await (await canjear()).cambiarContrasena(secreto('otra-nueva-larga'));

    const marcas = peticiones
      .filter(({ ruta }) => ruta === '/user')
      .map(({ cuerpo }) => (cuerpo.data as { sobre: string }).sobre);
    expect(marcas).toEqual([expect.stringMatching(/^.{32}$/), expect.stringMatching(/^.{32}$/)]);
    expect(marcas[0]).not.toBe(marcas[1]);
  });

  it('dejarlo a medias no deja a nadie dentro', async () => {
    await canjear();

    expect([...guardado.keys()]).toEqual([]);
    await expect(sesionActual()).resolves.toBeNull();
  });

  it('un código que no vale se dice, y no se cambia nada', async () => {
    fallos['/verify'] = { estado: 403, codigo: 'otp_expired' };

    await expect(canjear()).rejects.toMatchObject({
      claveMensaje: 'errores.cuenta.codigoNoValido',
    });
    expect(peticiones).toHaveLength(1);
  });

  it('si el servidor no la acepta, se puede repetir sin otro código', async () => {
    const abierta = await canjear();
    fallos['/user'] = { estado: 422, codigo: 'weak_password' };

    await expect(abierta.cambiarContrasena(secreto('12345678'))).rejects.toMatchObject({
      claveMensaje: 'errores.cuenta.contrasenaDebil',
    });
    await expect(abierta.cambiarContrasena(secreto('una-nueva-larga'))).resolves.toBeUndefined();
    expect(peticiones.filter(({ ruta }) => ruta === '/verify')).toHaveLength(1);
  });

  it('si ya era esa, vale igual y también cierra las demás sesiones', async () => {
    const abierta = await canjear();
    fallos['/user'] = { estado: 422, codigo: 'same_password' };

    await expect(abierta.cambiarContrasena(secreto('la-de-siempre'))).resolves.toBeUndefined();
    expect(peticiones.at(-1)?.ruta).toBe('/logout?scope=global');
  });

  it.each(['sinRed' as const, { estado: 500 }])(
    'cambiada la contraseña, que no se cierren las demás no es un error (%j)',
    async (fallo) => {
      const abierta = await canjear();
      fallos['/logout'] = fallo;

      await expect(abierta.cambiarContrasena(secreto('una-nueva-larga'))).resolves.toBeUndefined();
    },
  );
});
