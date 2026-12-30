// Entrar con Google o con Apple.
//
// ── Decisiones de diseño (Opus) ───────────────────────────────────────────
//
// 1. **Solo dicen quién es.** Lo escrito sigue cerrado con una contraseña que ellos no
//    conocen (ver `contrasena.ts`), y con qué se abre lo decide `entrarPorPuerta`. De aquí
//    sale una sesión, igual que de escribir el correo y la contraseña.
//
// 2. **Google, en el navegador del sistema.** Al volver, la dirección trae un código, y en
//    Android cualquier aplicación puede registrar `agendadelider://` y quedarse con él. Por
//    eso va con PKCE (RFC 7636): el código solo lo canjea quien tenga el verificador, que no
//    sale de este teléfono hasta ese momento. Lo hace esto y no el SDK porque sin WebCrypto,
//    que en los teléfonos no está, el SDK sortea el verificador con `Math.random` y lo manda
//    tal cual en la dirección: entonces no protege de nada.
//
// 3. **El verificador va al almacén seguro**, no solo a la memoria: Android puede cerrar la
//    aplicación mientras se está en el navegador. Vale una vez y durante unos minutos, y
//    sin él lo que vuelva se ignora.
//
// 4. **Apple, con el botón del sistema**, que solo existe en el iPhone. No hay dirección a la
//    que volver, y lo que impide reutilizar su respuesta es un número de un solo uso.
//
// Nada de este archivo debe registrar un código, un verificador ni una dirección de vuelta.
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex } from '@noble/hashes/utils.js';
import * as Apple from 'expo-apple-authentication';
import * as AlmacenSeguro from 'expo-secure-store';
import * as Navegador from 'expo-web-browser';
import { Linking, Platform } from 'react-native';
import { z } from 'zod';

import { configuracion } from '@shared/constants/configuracion';
import { ErrorApp } from '@shared/errores/erroresApp';
import { generarBytesAleatorios } from '@shared/services/crypto/aleatoriedad';
import { aBase64, aBytes } from '@shared/services/crypto/codificacion';
import type { UsuarioSesion } from '@shared/state/estadoSesion';

import { clienteSupabase } from '../supabase/clienteSupabase';
import { traducir } from './servicioAutenticacion';

export type Puerta = 'google' | 'apple';

/** A dónde vuelve el navegador. Tiene que estar en las direcciones permitidas de Supabase. */
export const VUELTA = 'agendadelider://entrar';

const INTENTO = 'qfaith.entrada_google';
/** Lo que se tarda en elegir la cuenta, con el segundo paso de Google incluido. */
const INTENTO_CADUCA_MS = 10 * 60_000;
const ESPERA_DE_AJUSTES_MS = 8_000;
const ESPERA_DEL_CANJE_MS = 30_000;

const NO_SE_PUDO = 'errores.cuenta.puertaNoAbre';

const noSePudo = (codigo: string): ErrorApp =>
  new ErrorApp({
    codigo,
    categoria: 'autenticacion',
    claveMensaje: NO_SE_PUDO,
    puedeReintentarse: true,
  });

/** Una petición a Supabase Auth que no se queda esperando para siempre. */
async function pedir(ruta: string, esperaMs: number, cuerpo?: object): Promise<Response> {
  const corte = new AbortController();
  const reloj = setTimeout(() => corte.abort(), esperaMs);
  try {
    return await fetch(`${configuracion.supabase.url}/auth/v1${ruta}`, {
      headers: {
        apikey: configuracion.supabase.claveAnonima,
        'Content-Type': 'application/json',
      },
      signal: corte.signal,
      ...(cuerpo === undefined ? {} : { method: 'POST', body: JSON.stringify(cuerpo) }),
    });
  } catch {
    // Sin la causa: lleva dentro la dirección.
    throw traducir({ status: 0 });
  } finally {
    clearTimeout(reloj);
  }
}

// ─── Cuáles hay ─────────────────────────────────────────────────────────────

const esquemaAjustes = z.object({
  mailer_autoconfirm: z.boolean(),
  external: z.object({ google: z.boolean().default(false), apple: z.boolean().default(false) }),
});

/**
 * Las puertas que tiene puestas el proyecto, en el orden en que se enseñan.
 *
 * **Ninguna si el proyecto no comprueba los correos.** Entonces cualquiera puede crear una
 * cuenta con el correo de otra persona y esperar a que su dueño entre con Google: Supabase
 * las junta, y los dos estarían en la misma.
 */
export async function puertasAbiertas(): Promise<readonly Puerta[]> {
  const respuesta = await pedir('/settings', ESPERA_DE_AJUSTES_MS);
  if (!respuesta.ok) throw traducir({ status: respuesta.status });
  const { external, mailer_autoconfirm: sinComprobarCorreos } = esquemaAjustes.parse(
    await respuesta.json(),
  );
  if (sinComprobarCorreos) return [];
  const puestas: Readonly<Record<Puerta, boolean>> = {
    apple: external.apple && configuracion.entrarConApple && Platform.OS === 'ios',
    google: external.google,
  };
  return (['apple', 'google'] as const).filter((cual) => puestas[cual]);
}

// ─── Entrar ─────────────────────────────────────────────────────────────────

/** Un intento a la vez: dos a medias se gastarían el uno al otro lo que hace falta al volver. */
let entrando = false;

async function deUnoEnUno(
  intentar: () => Promise<UsuarioSesion | null>,
): Promise<UsuarioSesion | null> {
  if (entrando) return null;
  entrando = true;
  try {
    return await intentar();
  } finally {
    entrando = false;
  }
}

const aBase64Url = (bytes: Uint8Array): string =>
  aBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

/** Imposible de adivinar, y con la forma que pide RFC 7636. */
const deUnSoloUso = (): string => aBase64Url(generarBytesAleatorios(32));

interface Identificado {
  readonly id: string;
  readonly email?: string | undefined;
  readonly user_metadata: Readonly<Record<string, unknown>>;
}

/** Lo que Google manda sin que se le pida, y aquí no se usa. */
const DE_SOBRA = ['name', 'full_name', 'given_name', 'family_name', 'picture', 'avatar_url'];

async function comoUsuario(quien: Identificado): Promise<UsuarioSesion> {
  // Las llaves salen también del correo: sin él no hay con qué hacerlas.
  if (quien.email === undefined || quien.email === '') throw noSePudo('SIN_CORREO');

  const sobra = DE_SOBRA.filter((dato) => dato in quien.user_metadata);
  if (sobra.length > 0) {
    // Supabase los vuelve a guardar cada vez que se entra por aquí, así que se quitan cada
    // vez. Que no se pueda no es motivo para no entrar: será la próxima.
    await clienteSupabase()
      .auth.updateUser({ data: Object.fromEntries(sobra.map((dato) => [dato, null])) })
      .catch(() => undefined);
  }
  return { id: quien.id, correo: quien.email };
}

// ─── Google ─────────────────────────────────────────────────────────────────

const OPCIONES = {
  keychainAccessible: AlmacenSeguro.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
} as const;

const esquemaIntento = z.object({ verificador: z.string().min(43), hasta: z.number() });

/** Lo lee y lo borra: con un verificador no se puede canjear dos veces. */
async function gastarIntento(): Promise<string | null> {
  const guardado = await AlmacenSeguro.getItemAsync(INTENTO, OPCIONES);
  if (guardado === null) return null;
  await AlmacenSeguro.deleteItemAsync(INTENTO, OPCIONES);
  const intento = esquemaIntento.safeParse(JSON.parse(guardado));
  return intento.success && intento.data.hasta > Date.now() ? intento.data.verificador : null;
}

function direccionDeGoogle(verificador: string): string {
  const parametros = new URLSearchParams({
    provider: 'google',
    redirect_to: VUELTA,
    code_challenge: aBase64Url(sha256(aBytes(verificador))),
    code_challenge_method: 's256',
    // Que pregunte con cuál. Sin esto entra sola la última que se usó en este teléfono, que
    // puede ser la de otra persona.
    prompt: 'select_account',
  });
  return `${configuracion.supabase.url}/auth/v1/authorize?${parametros.toString()}`;
}

/**
 * Se ha vuelto sin llegar a entrar: no es un error, y no se dice nada.
 *
 * Supabase usa el mismo cuando es él quien no deja entrar —una cuenta suspendida, un correo
 * que Google no ha comprobado—, y entonces pone además su propio código. Eso sí se dice: si
 * no, la pantalla se quedaría igual una vez tras otra.
 */
const CANCELADO = 'access_denied';

/**
 * El código que trae la dirección de vuelta, o `null` si no trae ninguno.
 *
 * Solo el código. Una dirección con la sesión puesta no la ha pedido nadie desde aquí.
 */
function codigoDe(direccion: string): string | null {
  const [donde, ...resto] = direccion.split(/[?#]/);
  if (donde?.replace(/\/$/, '') !== VUELTA) return null;
  const parametros = new URLSearchParams(resto.join('&'));
  const error = parametros.get('error');
  const loHaDejado = error === CANCELADO && !parametros.has('error_code');
  // El motivo no se propaga: lo escribe quien está al otro lado, y puede llevar el correo.
  if (error !== null && !loHaDejado) throw noSePudo('GOOGLE_NO_ENTRA');
  return error === null ? parametros.get('code') : null;
}

const esquemaSesion = z.object({
  access_token: z.string().min(1),
  refresh_token: z.string().min(1),
});
const esquemaError = z.object({ error_code: z.string().optional() });

async function canjear(codigo: string, verificador: string): Promise<UsuarioSesion> {
  const respuesta = await pedir('/token?grant_type=pkce', ESPERA_DEL_CANJE_MS, {
    auth_code: codigo,
    code_verifier: verificador,
  });
  const cuerpo: unknown = await respuesta.json().catch(() => null);
  if (!respuesta.ok) {
    const code = esquemaError.safeParse(cuerpo).data?.error_code;
    throw traducir({ status: respuesta.status, code }, NO_SE_PUDO);
  }
  const sesion = esquemaSesion.safeParse(cuerpo);
  if (!sesion.success) throw noSePudo('SESION_NO_EMITIDA');

  // Hasta aquí no ha cambiado nada de lo que hubiera en el teléfono.
  const { data, error } = await clienteSupabase().auth.setSession(sesion.data);
  if (error !== null) throw traducir(error, NO_SE_PUDO);
  if (data.user === null) throw noSePudo('SESION_NO_EMITIDA');
  return comoUsuario(data.user);
}

/** Lo que vuelve solo sirve si hay un intento esperándolo. */
async function terminar(direccion: string): Promise<UsuarioSesion | null> {
  const verificador = await gastarIntento();
  if (verificador === null) return null;
  const codigo = codigoDe(direccion);
  return codigo === null ? null : canjear(codigo, verificador);
}

/** `null` si la persona lo deja: ha cerrado el navegador o ha dicho que no. */
export function entrarConGoogle(): Promise<UsuarioSesion | null> {
  return deUnoEnUno(async () => {
    const verificador = deUnSoloUso();
    await AlmacenSeguro.setItemAsync(
      INTENTO,
      JSON.stringify({ verificador, hasta: Date.now() + INTENTO_CADUCA_MS }),
      OPCIONES,
    );
    const vuelta = await Navegador.openAuthSessionAsync(direccionDeGoogle(verificador), VUELTA, {
      // En Android, en la misma tarea: al volver se cierra solo. En una aparte se quedaría
      // abierto detrás, y cambiar de aplicación parecería haberlo dejado.
      createTask: false,
    }).catch(() => {
      throw noSePudo('SIN_NAVEGADOR');
    });
    if (vuelta.type === 'success') return terminar(vuelta.url);
    await gastarIntento();
    return null;
  });
}

/**
 * Termina lo que Android cortó al cerrar la aplicación con el navegador delante.
 *
 * Entonces la dirección de vuelta es la que la abre. `null` si no se estaba esperando
 * ninguna, que es lo normal: con eso no se le pregunta nada al servidor.
 */
export function recogerVueltaDeGoogle(): Promise<UsuarioSesion | null> {
  return deUnoEnUno(async () => {
    const direccion = await Linking.getInitialURL();
    return direccion?.startsWith(VUELTA) === true ? terminar(direccion) : null;
  });
}

// ─── Apple ──────────────────────────────────────────────────────────────────

const LO_DEJA = 'ERR_REQUEST_CANCELED';

/** `null` si la persona lo deja. */
export function entrarConApple(): Promise<UsuarioSesion | null> {
  return deUnoEnUno(async () => {
    const nonce = deUnSoloUso();
    let token: string | null;
    try {
      ({ identityToken: token } = await Apple.signInAsync({
        requestedScopes: [Apple.AppleAuthenticationScope.EMAIL],
        // Apple firma este resumen dentro de su respuesta, y Supabase lo compara con el
        // original. Una respuesta de otra vez no sirve.
        nonce: bytesToHex(sha256(aBytes(nonce))),
      }));
    } catch (causa) {
      if ((causa as { code?: unknown } | null)?.code === LO_DEJA) return null;
      throw noSePudo('APPLE_NO_ENTRA');
    }
    if (token === null) throw noSePudo('APPLE_NO_ENTRA');

    const { data, error } = await clienteSupabase().auth.signInWithIdToken({
      provider: 'apple',
      token,
      nonce,
    });
    if (error !== null) throw traducir(error, NO_SE_PUDO);
    if (data.user === null) throw noSePudo('SESION_NO_EMITIDA');
    return comoUsuario(data.user);
  });
}
