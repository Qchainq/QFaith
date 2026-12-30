// Con el SDK de verdad, y un servidor de cuentas y un navegador de mentira.
//
// El servidor hace lo que hace Supabase con PKCE: guarda el resumen que se le dio al
// empezar y solo entrega la sesión a quien trae de qué salió. Lo que se vigila es que nadie
// más pueda terminar lo que se empezó aquí, y que lo que vuelva sin pedirlo no cambie nada.
import { createHash } from 'node:crypto';

import * as Apple from 'expo-apple-authentication';
import * as AlmacenSeguro from 'expo-secure-store';
import * as Navegador from 'expo-web-browser';
import { Linking, Platform } from 'react-native';

import { configuracion } from '@shared/constants/configuracion';
import { esErrorApp } from '@shared/errores/erroresApp';

import { soltarClienteSupabase } from '../../supabase/clienteSupabase';
import {
  entrarConApple,
  entrarConGoogle,
  puertasAbiertas,
  recogerVueltaDeGoogle,
  VUELTA,
} from '../puertas';
import { sesionActual } from '../servicioAutenticacion';

const CORREO = 'persona@ejemplo.test';
const ID = '11111111-1111-4111-8111-111111111111';
const CODIGO = 'codigo-de-un-solo-uso';
const base64url = (valor: unknown) => Buffer.from(JSON.stringify(valor)).toString('base64url');
const resumen = (texto: string, forma: 'hex' | 'base64url') =>
  createHash('sha256').update(texto).digest(forma);

interface Usuario {
  readonly id: string;
  readonly email?: string;
  readonly app_metadata: Record<string, unknown>;
  user_metadata: Record<string, unknown>;
}
const nuevoUsuario = (cambios: Partial<Usuario> = {}): Usuario => ({
  id: ID,
  email: CORREO,
  app_metadata: { provider: 'google', providers: ['google'] },
  user_metadata: { email: CORREO },
  ...cambios,
});
const sesionDe = (usuario: Usuario) => ({
  access_token: [
    base64url({ alg: 'HS256', typ: 'JWT' }),
    base64url({ sub: usuario.id, exp: 4_102_444_800 }),
    'firmadas',
  ].join('.'),
  refresh_token: `renovar-${usuario.id}`,
  token_type: 'bearer',
  expires_in: 3600,
  user: usuario,
});

interface Peticion {
  readonly metodo: string;
  readonly ruta: string;
  readonly cuerpo: Record<string, unknown>;
}

let usuario: Usuario;
let peticiones: Peticion[];
/** Los códigos por canjear, con el resumen que se dio al pedirlos. */
let codigos: Record<string, string>;
let ajustes: object | string;
let fallos: Record<string, { estado: number; codigo?: string } | 'sinRed'>;
/** El número de un solo uso que Apple habría firmado. */
let firmadoPorApple: string | undefined;

const responder = (datos: unknown, status = 200) =>
  new Response(typeof datos === 'string' ? datos : JSON.stringify(datos), {
    status,
    headers: { 'Content-Type': 'application/json', 'x-supabase-api-version': '2024-01-01' },
  });
const rechazar = (status: number, codigo?: string) =>
  responder({ error_code: codigo, msg: `falla ${CORREO}` }, status);

const servidor: typeof fetch = async (entrada, opciones) => {
  const url = new URL(String(entrada));
  const ruta = url.pathname.replace('/auth/v1', '') + url.search;
  const cuerpo = typeof opciones?.body === 'string' ? JSON.parse(opciones.body) : {};
  peticiones.push({ metodo: opciones?.method ?? 'GET', ruta, cuerpo });
  const fallo = fallos[ruta];
  delete fallos[ruta];
  if (fallo === 'sinRed') throw new TypeError(`Network request failed: ${String(entrada)}`);
  if (fallo !== undefined) return rechazar(fallo.estado, fallo.codigo);

  switch (ruta) {
    case '/settings':
      return responder(ajustes);
    case '/token?grant_type=pkce': {
      const reto = codigos[cuerpo.auth_code];
      if (reto === undefined) return rechazar(404, 'flow_state_not_found');
      if (resumen(cuerpo.code_verifier, 'base64url') !== reto) {
        return rechazar(400, 'bad_code_verifier');
      }
      delete codigos[cuerpo.auth_code];
      return responder(sesionDe(usuario));
    }
    case '/token?grant_type=id_token':
      return resumen(cuerpo.nonce, 'hex') === firmadoPorApple
        ? responder(sesionDe(usuario))
        : rechazar(400, 'validation_failed');
    default:
      if (cuerpo.data !== undefined) {
        const quedan = { ...usuario.user_metadata, ...cuerpo.data };
        usuario.user_metadata = Object.fromEntries(
          Object.entries(quedan).filter(([, valor]) => valor !== null),
        );
      }
      return responder(usuario);
  }
};

const guardado = (AlmacenSeguro as unknown as { __almacen: Map<string, string> }).__almacen;
const abrirNavegador = jest.mocked(Navegador.openAuthSessionAsync);
const pedirAApple = jest.mocked(Apple.signInAsync);
const rutas = () => peticiones.map(({ ruta }) => ruta);
const ENTRAR = '/token?grant_type=pkce';

/** La persona elige su cuenta y Google la manda de vuelta. */
function eligeSuCuenta(vuelve = `${VUELTA}?code=${CODIGO}`) {
  abrirNavegador.mockImplementation(async (direccion) => {
    codigos[CODIGO] = new URL(direccion).searchParams.get('code_challenge') ?? '';
    return { type: 'success', url: vuelve };
  });
}

async function falloDe(promesa: Promise<unknown>) {
  const causa = await promesa.then(
    () => null,
    (error: unknown) => error,
  );
  if (!esErrorApp(causa)) throw new Error('no ha fallado como debía');
  // Ni el correo, ni el código, ni la dirección: acabarían en un registro.
  const todo = `${causa.message} ${JSON.stringify(causa)} ${String(causa.cause ?? '')}`;
  for (const callado of [CORREO, CODIGO, VUELTA, 'code_verifier']) {
    expect(todo).not.toContain(callado);
  }
  return causa.claveMensaje;
}

beforeEach(() => {
  usuario = nuevoUsuario();
  peticiones = [];
  codigos = {};
  fallos = {};
  firmadoPorApple = undefined;
  ajustes = { mailer_autoconfirm: false, external: { google: true, apple: true, email: true } };
  guardado.clear();
  soltarClienteSupabase();
  jest.spyOn(globalThis, 'fetch').mockImplementation(servidor);
  jest.replaceProperty(Platform, 'OS', 'ios');
  jest.replaceProperty(configuracion, 'entrarConApple', true);
});
afterEach(() => jest.restoreAllMocks());

describe('qué puertas se enseñan', () => {
  it('las que tiene puestas el proyecto, y la de Apple la primera', async () => {
    await expect(puertasAbiertas()).resolves.toEqual(['apple', 'google']);

    ajustes = { mailer_autoconfirm: false, external: { google: true, apple: false } };
    await expect(puertasAbiertas()).resolves.toEqual(['google']);

    ajustes = { mailer_autoconfirm: false, external: { email: true } };
    await expect(puertasAbiertas()).resolves.toEqual([]);
  });

  it('la de Apple, solo en un iPhone y si se compiló con su permiso', async () => {
    jest.replaceProperty(configuracion, 'entrarConApple', false);
    await expect(puertasAbiertas()).resolves.toEqual(['google']);

    jest.replaceProperty(configuracion, 'entrarConApple', true);
    jest.replaceProperty(Platform, 'OS', 'android');
    await expect(puertasAbiertas()).resolves.toEqual(['google']);
  });

  it('ninguna si el proyecto no comprueba los correos', async () => {
    // Alguien podría tener ya una cuenta con el correo de quien entra con Google.
    ajustes = { mailer_autoconfirm: true, external: { google: true, apple: true } };
    await expect(puertasAbiertas()).resolves.toEqual([]);
  });

  it('si el servidor no contesta, contesta otra cosa o está caído, no se da por buena ninguna', async () => {
    fallos = { '/settings': 'sinRed' };
    await expect(falloDe(puertasAbiertas())).resolves.toBe('errores.cuenta.sinConexion');
    fallos = { '/settings': { estado: 503 } };
    await expect(falloDe(puertasAbiertas())).resolves.toBe('errores.servidor');
    ajustes = { external: { google: true } };
    await expect(puertasAbiertas()).rejects.toThrow();
  });

  it('no espera para siempre', async () => {
    jest.useFakeTimers();
    try {
      jest.spyOn(globalThis, 'fetch').mockImplementation(
        (_, opciones) =>
          new Promise((__, rechazarla) => {
            opciones?.signal?.addEventListener('abort', () => rechazarla(new Error('cortada')));
          }),
      );
      const fallo = falloDe(puertasAbiertas());
      await jest.advanceTimersByTimeAsync(8_000);
      await expect(fallo).resolves.toBe('errores.cuenta.sinConexion');
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('entrar con Google', () => {
  it('abre su sesión, y queda guardada como la de siempre', async () => {
    eligeSuCuenta();

    await expect(entrarConGoogle()).resolves.toEqual({ id: ID, correo: CORREO });

    await expect(sesionActual()).resolves.toEqual({ id: ID, correo: CORREO, porPuerta: true });
  });

  it('en la dirección va el resumen, y nunca de qué sale', async () => {
    eligeSuCuenta();
    await entrarConGoogle();

    const [direccion, vuelta, opciones] = abrirNavegador.mock.calls[0]!;
    const { origin, pathname, searchParams } = new URL(direccion);
    expect(`${origin}${pathname}`).toBe(`${configuracion.supabase.url}/auth/v1/authorize`);
    expect(Object.fromEntries(searchParams)).toEqual({
      provider: 'google',
      redirect_to: 'agendadelider://entrar',
      code_challenge: expect.stringMatching(/^[A-Za-z0-9_-]{43}$/),
      code_challenge_method: 's256',
      prompt: 'select_account',
    });
    expect(vuelta).toBe('agendadelider://entrar');
    // En una tarea aparte, Android no lo cierra al volver.
    expect(opciones).toMatchObject({ createTask: false });

    const { code_verifier: verificador } = peticiones.find(({ ruta }) => ruta === ENTRAR)!.cuerpo;
    expect(verificador).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(direccion).not.toContain(verificador);
    expect(resumen(String(verificador), 'base64url')).toBe(searchParams.get('code_challenge'));
  });

  it('cada vez es otro, y no queda guardado', async () => {
    eligeSuCuenta();
    await entrarConGoogle();
    await entrarConGoogle();

    const [uno, otro] = peticiones.filter(({ ruta }) => ruta === ENTRAR);
    expect(uno?.cuerpo.code_verifier).not.toBe(otro?.cuerpo.code_verifier);
    expect([...guardado.keys()].join()).not.toContain('entrada_google');
  });

  it.each([
    ['cierra el navegador', { type: 'cancel' }],
    ['vuelve atrás en Android', { type: 'dismiss' }],
    ['dice que no', { type: 'success', url: `${VUELTA}?error=access_denied#e=1` }],
    ['vuelve sin código', { type: 'success', url: VUELTA }],
    ['vuelve a otro sitio', { type: 'success', url: `agendadelider://otra?code=${CODIGO}` }],
    // Lo que trae una sesión hecha no lo ha pedido nadie desde aquí.
    ['vuelve con una sesión', { type: 'success', url: `${VUELTA}#access_token=a&refresh_token=b` }],
  ] as const)('si %s no pasa nada, ni queda nada a medias', async (_, vuelta) => {
    abrirNavegador.mockResolvedValue(vuelta as never);

    await expect(entrarConGoogle()).resolves.toBeNull();

    expect(peticiones).toEqual([]);
    expect(guardado.size).toBe(0);
    await expect(sesionActual()).resolves.toBeNull();
  });

  it('lo que no sale se dice, sin contar por qué', async () => {
    const TEXTO = 'errores.cuenta.puertaNoAbre';
    eligeSuCuenta(`${VUELTA}?error=server_error&error_description=falla+${CORREO}`);
    await expect(falloDe(entrarConGoogle())).resolves.toBe(TEXTO);
    // Empieza igual que cuando es la persona quien dice que no, y aquí no lo ha dicho.
    eligeSuCuenta(`${VUELTA}?error=access_denied&error_code=signup_disabled`);
    await expect(falloDe(entrarConGoogle())).resolves.toBe(TEXTO);

    abrirNavegador.mockRejectedValue(new Error(`no hay navegador para ${VUELTA}`));
    await expect(falloDe(entrarConGoogle())).resolves.toBe(TEXTO);

    eligeSuCuenta();
    fallos = { [ENTRAR]: { estado: 422, codigo: 'signup_disabled' } };
    await expect(falloDe(entrarConGoogle())).resolves.toBe(TEXTO);
    fallos = { [ENTRAR]: { estado: 500 } };
    await expect(falloDe(entrarConGoogle())).resolves.toBe('errores.servidor');
    await expect(sesionActual()).resolves.toBeNull();
  });

  it('sin red al canjear o al abrir la sesión, sigue la que hubiera y se puede repetir', async () => {
    eligeSuCuenta();
    await entrarConGoogle();
    usuario = nuevoUsuario({ id: '22222222-2222-4222-8222-222222222222', email: 'otra@e.test' });
    for (const ruta of [ENTRAR, '/user']) {
      fallos = { [ruta]: 'sinRed' };
      await expect(falloDe(entrarConGoogle())).resolves.toBe('errores.cuenta.sinConexion');
      await expect(sesionActual()).resolves.toMatchObject({ id: ID });
    }

    await expect(entrarConGoogle()).resolves.toEqual({ id: usuario.id, correo: 'otra@e.test' });
    await expect(sesionActual()).resolves.toMatchObject({ id: usuario.id });
  });

  it('un solo intento a la vez', async () => {
    let volver: (con: never) => void = () => undefined;
    abrirNavegador.mockImplementation(() => new Promise((resolver) => (volver = resolver)));
    const primero = entrarConGoogle();

    await expect(entrarConGoogle()).resolves.toBeNull();
    await expect(entrarConApple()).resolves.toBeNull();
    await expect(recogerVueltaDeGoogle()).resolves.toBeNull();
    expect(abrirNavegador).toHaveBeenCalledTimes(1);

    volver({ type: 'cancel' } as never);
    await primero;
    eligeSuCuenta();
    await expect(entrarConGoogle()).resolves.toMatchObject({ id: ID });
  });

  it('quita el nombre y la foto que manda Google, cada vez que se entra', async () => {
    const deSobra = { name: 'Ana Prueba', full_name: 'Ana Prueba', picture: 'x', avatar_url: 'x' };
    usuario = nuevoUsuario({ user_metadata: { email: CORREO, sobre: 'marca', ...deSobra } });
    eligeSuCuenta();
    await entrarConGoogle();
    // La marca de la contraseña se queda: con ella se sabe si un cambio llegó.
    expect(usuario.user_metadata).toEqual({ email: CORREO, sobre: 'marca' });

    // Que no se pueda no impide entrar. Y la llamada de antes a `/user` es otra.
    usuario.user_metadata = { ...usuario.user_metadata, ...deSobra };
    jest
      .spyOn(globalThis, 'fetch')
      .mockImplementation((entrada, opciones) =>
        opciones?.method === 'PUT'
          ? Promise.reject(new TypeError('Network request failed'))
          : servidor(entrada, opciones),
      );
    await expect(entrarConGoogle()).resolves.toMatchObject({ id: ID });
  });

  it('sin correo no hay con qué hacer las llaves: no se entra', async () => {
    const { email: _, ...sinCorreo } = nuevoUsuario();
    usuario = sinCorreo;
    eligeSuCuenta();
    await expect(falloDe(entrarConGoogle())).resolves.toBe('errores.cuenta.puertaNoAbre');
  });
});

describe('si Android cerró la aplicación mientras se estaba en el navegador', () => {
  const abreLaAplicacion = (direccion: string | null) =>
    jest.spyOn(Linking, 'getInitialURL').mockResolvedValue(direccion);

  /** Se abre el navegador y ahí se acaba el proceso: solo queda lo guardado. */
  async function seCierraAMitad(): Promise<void> {
    eligeSuCuenta();
    await entrarConGoogle();
    // Lo que había en el almacén mientras el navegador estaba delante.
    const intento = jest
      .mocked(AlmacenSeguro.setItemAsync)
      .mock.calls.find(([clave]) => clave === 'qfaith.entrada_google')!;
    guardado.clear();
    guardado.set(intento[0], intento[1]);
    codigos[CODIGO] = resumen(JSON.parse(intento[1]).verificador, 'base64url');
    soltarClienteSupabase();
    peticiones = [];
  }

  it('se termina al abrirla, y solo una vez', async () => {
    await seCierraAMitad();
    abreLaAplicacion(`${VUELTA}?code=${CODIGO}`);

    await expect(recogerVueltaDeGoogle()).resolves.toEqual({ id: ID, correo: CORREO });
    await expect(sesionActual()).resolves.toMatchObject({ id: ID });

    // Android sigue dando la misma dirección mientras no se cierre del todo.
    peticiones = [];
    await expect(recogerVueltaDeGoogle()).resolves.toBeNull();
    expect(peticiones).toEqual([]);
  });

  it('lo que nadie ha pedido se ignora sin preguntar al servidor', async () => {
    abreLaAplicacion(`${VUELTA}?code=${CODIGO}`);
    await expect(recogerVueltaDeGoogle()).resolves.toBeNull();
    abreLaAplicacion(`${VUELTA}?error=server_error`);
    await expect(recogerVueltaDeGoogle()).resolves.toBeNull();
    expect(peticiones).toEqual([]);
  });

  it('un código de otra persona no sirve aquí', async () => {
    await seCierraAMitad();
    codigos['de-otra'] = resumen(
      'un verificador que está en otro teléfono, y no aquí',
      'base64url',
    );
    abreLaAplicacion(`${VUELTA}?code=de-otra`);

    await expect(falloDe(recogerVueltaDeGoogle())).resolves.toBe('errores.cuenta.puertaNoAbre');

    expect(rutas()).toEqual([ENTRAR]);
    await expect(sesionActual()).resolves.toBeNull();
  });

  it('pasado un rato ya no vale', async () => {
    await seCierraAMitad();
    abreLaAplicacion(`${VUELTA}?code=${CODIGO}`);
    jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 11 * 60_000);

    await expect(recogerVueltaDeGoogle()).resolves.toBeNull();
    expect(peticiones).toEqual([]);
  });

  it('abierta de otra forma no toca lo que se esté esperando', async () => {
    await seCierraAMitad();
    for (const direccion of [null, 'agendadelider://', 'https://ejemplo.test/entrar']) {
      abreLaAplicacion(direccion);
      await expect(recogerVueltaDeGoogle()).resolves.toBeNull();
    }
    expect(guardado.has('qfaith.entrada_google')).toBe(true);
  });
});

describe('entrar con Apple', () => {
  const credencial = (identityToken: string | null) =>
    ({ user: 'a', identityToken, email: CORREO }) as Apple.AppleAuthenticationCredential;

  it('a Apple le va el resumen, y a Supabase de qué sale', async () => {
    pedirAApple.mockImplementation(async (opciones) => {
      firmadoPorApple = opciones?.nonce;
      return credencial('firmado-por-apple');
    });

    await expect(entrarConApple()).resolves.toEqual({ id: ID, correo: CORREO });

    // El correo y nada más: el nombre no hace falta para nada.
    expect(pedirAApple.mock.calls).toEqual([
      [{ requestedScopes: [1], nonce: expect.stringMatching(/^[0-9a-f]{64}$/) }],
    ]);
    const { cuerpo } = peticiones[0]!;
    expect(cuerpo).toMatchObject({ provider: 'apple', id_token: 'firmado-por-apple' });
    expect(cuerpo.nonce).not.toBe(firmadoPorApple);
    await expect(sesionActual()).resolves.toMatchObject({ id: ID });
  });

  it('una respuesta de otra vez no sirve', async () => {
    firmadoPorApple = resumen('el de la otra vez', 'hex');
    pedirAApple.mockResolvedValue(credencial('firmado-por-apple'));

    await expect(falloDe(entrarConApple())).resolves.toBe('errores.cuenta.puertaNoAbre');
    await expect(sesionActual()).resolves.toBeNull();
  });

  it('dejarlo no es un error; lo demás se dice', async () => {
    const con = (code: string) => Object.assign(new Error(`falla ${CORREO}`), { code });
    pedirAApple.mockRejectedValueOnce(con('ERR_REQUEST_CANCELED'));
    await expect(entrarConApple()).resolves.toBeNull();

    pedirAApple.mockRejectedValueOnce(con('ERR_REQUEST_UNKNOWN'));
    await expect(falloDe(entrarConApple())).resolves.toBe('errores.cuenta.puertaNoAbre');
    pedirAApple.mockResolvedValueOnce(credencial(null));
    await expect(falloDe(entrarConApple())).resolves.toBe('errores.cuenta.puertaNoAbre');
    pedirAApple.mockResolvedValueOnce(credencial('firmado-por-apple'));
    fallos = { '/token?grant_type=id_token': 'sinRed' };
    await expect(falloDe(entrarConApple())).resolves.toBe('errores.cuenta.sinConexion');
  });
});
