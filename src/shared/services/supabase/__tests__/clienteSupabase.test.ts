// Que la cuenta tampoco se quede esperando a la red para siempre.
//
// Con el SDK de verdad: lo que importa es qué hace él cuando se le corta, y que el error que
// sale sea el de no tener conexión y no uno que hable de la contraseña.
import { configuracion } from '@shared/constants/configuracion';

import { iniciarSesion, pedirOtroCodigoDeAlta } from '../../auth/servicioAutenticacion';
import type { SecretoDeAcceso } from '../../crypto/contrasena';
import { clienteDeUnSoloUso, clienteSupabase, soltarClienteSupabase } from '../clienteSupabase';

const { limiteMs } = configuracion.red;
const CORREO = 'persona@ejemplo.test';

let red: jest.SpyInstance<Promise<Response>, Parameters<typeof fetch>>;

/** Acepta la conexión y no contesta. Como `fetch`, falla si se le corta. */
const callada = (_: unknown, opciones?: RequestInit): Promise<Response> =>
  new Promise((_resolver, rechazar) => {
    opciones?.signal?.addEventListener('abort', () => rechazar(new Error('cortada')));
  });

beforeEach(() => {
  jest.useFakeTimers();
  red = jest.spyOn(globalThis, 'fetch').mockImplementation(callada);
});
afterEach(() => {
  soltarClienteSupabase();
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const como = (promesa: Promise<unknown>) => {
  const visto = { acabada: false, error: null as unknown };
  promesa.then(
    () => (visto.acabada = true),
    (causa: unknown) => Object.assign(visto, { acabada: true, error: causa }),
  );
  return visto;
};

it.each([
  [
    'el de siempre',
    () => iniciarSesion({ correo: CORREO, secreto: 'Q1.secreto' as SecretoDeAcceso }),
  ],
  ['el de un solo uso', () => pedirOtroCodigoDeAlta(CORREO)],
])('%s se rinde si no contestan, y dice que es la red', async (_cual, pedir) => {
  const visto = como(pedir());

  await jest.advanceTimersByTimeAsync(limiteMs - 1);
  expect(visto.acabada).toBe(false);
  await jest.advanceTimersByTimeAsync(1);

  expect(visto).toMatchObject({
    acabada: true,
    error: { claveMensaje: 'errores.cuenta.sinConexion', puedeReintentarse: true },
  });
  expect(red.mock.calls[0]?.[1]?.signal?.aborted).toBe(true);
});

it('también si empieza a contestar y se queda a medias', async () => {
  red.mockImplementation(async () => {
    const aMedias = new Response('{}', { status: 200 });
    return Object.assign(aMedias, {
      text: () => new Promise(() => undefined),
      json: () => new Promise(() => undefined),
    });
  });
  const visto = como(pedirOtroCodigoDeAlta(CORREO));

  await jest.advanceTimersByTimeAsync(limiteMs);

  expect(visto).toMatchObject({ error: { claveMensaje: 'errores.cuenta.sinConexion' } });
});

it('lo que contestan llega como estaba, y no queda ningún reloj en marcha', async () => {
  red.mockImplementation(
    async () =>
      new Response(JSON.stringify({ code: 'email_not_confirmed', message: 'ñ' }), {
        status: 400,
        headers: { 'x-supabase-api-version': '2024-01-01' },
      }),
  );
  const { error } = await clienteDeUnSoloUso().auth.signInWithPassword({
    email: CORREO,
    password: 'x',
  });
  expect(error).toMatchObject({ code: 'email_not_confirmed', status: 400, message: 'ñ' });

  // Sin cuerpo: no se puede rehacer con uno vacío.
  red.mockImplementation(async () => new Response(null, { status: 204 }));
  await expect(clienteDeUnSoloUso().auth.admin.signOut('token', 'local')).resolves.toMatchObject({
    error: null,
  });
  expect(jest.getTimerCount()).toBe(0);
});

describe('si quien lo pide lo cancela', () => {
  const pedir = (signal: AbortSignal) =>
    clienteSupabase().from('cualquiera').select().abortSignal(signal).retry(false);

  it('se corta en ese momento, sin esperar al límite', async () => {
    const suyo = new AbortController();
    const visto = como(Promise.resolve(pedir(suyo.signal)));
    await jest.advanceTimersByTimeAsync(1000);
    expect(visto.acabada).toBe(false);

    suyo.abort();
    await jest.advanceTimersByTimeAsync(0);

    expect(visto.acabada).toBe(true);
    expect(red.mock.calls[0]?.[1]?.signal?.aborted).toBe(true);
  });

  it('y si ya venía cancelado, no llega a empezar', async () => {
    const suyo = new AbortController();
    suyo.abort();
    red.mockImplementation(async (_entrada, opciones) => {
      if (opciones?.signal?.aborted === true) throw new Error('cortada');
      return new Response('[]');
    });

    await expect(pedir(suyo.signal)).resolves.toMatchObject({ data: null });
  });
});
