// Autenticación contra Supabase.
//
// Servicio único: ningún módulo llama al SDK por su cuenta. Aquí solo se
// gestiona **la identidad**, nunca las claves de cifrado. Son cosas
// separadas a propósito: la contraseña abre la cuenta en el servidor, pero
// no descifra nada. Quien se hiciera con ella vería sobres cifrados y poco
// más, porque la clave maestra ni sale del dispositivo ni se deriva de la
// contraseña.
import { ErrorApp } from '@shared/errores/erroresApp';
import type { UsuarioSesion } from '@shared/state/estadoSesion';

import { almacenamientoSesionSegura } from '../supabase/almacenamientoSesion';
import { claveDeSesion, clienteSupabase } from '../supabase/clienteSupabase';

export interface Credenciales {
  readonly correo: string;
  readonly contrasena: string;
}

export interface ResultadoAcceso {
  readonly usuario: UsuarioSesion;
  /**
   * Falso cuando Supabase exige confirmar el correo antes de emitir sesión.
   * El alta no puede continuar: sin token no hay forma de subir los sobres
   * de claves.
   */
  readonly conSesion: boolean;
}

/**
 * Traduce el error del proveedor a uno nuestro.
 *
 * El mensaje original no se propaga: puede mencionar el correo y acabaría en
 * un log (invariante 2). Solo se conserva el código, que no identifica a
 * nadie.
 */
function errorAutenticacion(codigo: string, claveMensaje: string, causa?: unknown): ErrorApp {
  return new ErrorApp(
    {
      codigo,
      categoria: 'autenticacion',
      claveMensaje,
      puedeReintentarse: false,
      contexto: { codigoProveedor: codigo },
    },
    causa,
  );
}

const ESPERA_MAXIMA_AL_SALIR_MS = 5_000;

interface ErrorProveedor {
  readonly code?: string | undefined;
}

function traducir(error: ErrorProveedor): ErrorApp {
  switch (error.code) {
    case 'invalid_credentials':
      return errorAutenticacion('CREDENCIALES_INVALIDAS', 'errores.cuenta.credencialesInvalidas');
    case 'user_already_exists':
    case 'email_exists':
      return errorAutenticacion('CORREO_YA_REGISTRADO', 'errores.cuenta.correoYaRegistrado');
    case 'weak_password':
      return errorAutenticacion('CONTRASENA_DEBIL', 'errores.cuenta.contrasenaDebil');
    case 'email_not_confirmed':
      return errorAutenticacion('CORREO_SIN_CONFIRMAR', 'errores.cuenta.correoSinConfirmar');
    case 'over_email_send_rate_limit':
    case 'over_request_rate_limit':
      return new ErrorApp({
        codigo: 'DEMASIADOS_INTENTOS',
        categoria: 'autenticacion',
        claveMensaje: 'errores.cuenta.demasiadosIntentos',
        puedeReintentarse: true,
      });
    default:
      return errorAutenticacion(
        error.code === undefined ? 'AUTENTICACION_FALLIDA' : error.code.toUpperCase(),
        'errores.autenticacion',
      );
  }
}

interface UsuarioProveedor {
  readonly id: string;
  readonly email?: string | undefined;
}

function comoUsuario(usuario: UsuarioProveedor, correoIntroducido: string): UsuarioSesion {
  return { id: usuario.id, correo: usuario.email ?? correoIntroducido };
}

export async function registrar(credenciales: Credenciales): Promise<ResultadoAcceso> {
  const { data, error } = await clienteSupabase().auth.signUp({
    email: credenciales.correo,
    password: credenciales.contrasena,
  });

  if (error !== null) {
    throw traducir(error);
  }
  if (data.user === null) {
    throw errorAutenticacion('ALTA_SIN_USUARIO', 'errores.autenticacion');
  }

  return {
    usuario: comoUsuario(data.user, credenciales.correo),
    conSesion: data.session !== null,
  };
}

export async function iniciarSesion(credenciales: Credenciales): Promise<ResultadoAcceso> {
  const { data, error } = await clienteSupabase().auth.signInWithPassword({
    email: credenciales.correo,
    password: credenciales.contrasena,
  });

  if (error !== null) {
    throw traducir(error);
  }
  if (data.user === null || data.session === null) {
    throw errorAutenticacion('SESION_NO_EMITIDA', 'errores.autenticacion');
  }

  return { usuario: comoUsuario(data.user, credenciales.correo), conSesion: true };
}

/**
 * Cierra la sesión en el servidor y borra la local.
 *
 * No toca la clave maestra: cerrar sesión no debe obligar a restaurar con la
 * frase al volver a entrar. Para borrar también las claves de este
 * dispositivo está `olvidarDispositivo()` del servicio de claves.
 *
 * La local se borra **aunque el servidor no conteste**. Sin red y con el token
 * caducado, el SDK devuelve el error y la deja donde estaba: quien había
 * cerrado sesión seguía dentro la próxima vez que se abría la aplicación.
 *
 * Y con un tope de espera: en ese mismo caso el SDK reintenta casi treinta
 * segundos, y salir no puede depender de la cobertura.
 */
export async function cerrarSesion(): Promise<void> {
  let reloj: ReturnType<typeof setTimeout> | undefined;
  const tope = new Promise<{ readonly error: ErrorProveedor }>((resolver) => {
    reloj = setTimeout(() => resolver({ error: {} }), ESPERA_MAXIMA_AL_SALIR_MS);
  });
  try {
    const { error } = await Promise.race([clienteSupabase().auth.signOut(), tope]);
    if (error !== null) {
      await almacenamientoSesionSegura.removeItem(claveDeSesion());
      throw traducir(error);
    }
  } finally {
    clearTimeout(reloj);
  }
}

/**
 * Lo que dice el servidor de la sesión guardada.
 *
 * `sinRespuesta` y `cerrada` no se pueden confundir: la primera es no tener
 * cobertura y la segunda es que alguien la cerró, quizá porque perdió el
 * teléfono. Tratarlas igual obliga a elegir entre echar a quien está sin red o
 * dejar dentro a quien ya no debería estar.
 */
export type EstadoSesionRemota =
  | { readonly tipo: 'vigente'; readonly usuario: UsuarioSesion }
  | { readonly tipo: 'sinRespuesta' }
  | { readonly tipo: 'cerrada' };

/** Los códigos con los que el servidor rechaza de verdad una sesión. */
const RECHAZOS = new Set([400, 401, 403, 404]);

function sinRespuesta(error: { readonly status?: number | undefined } | null | undefined): boolean {
  return error !== null && error !== undefined && !RECHAZOS.has(error.status ?? 0);
}

/** Puede tardar: sin red, el SDK reintenta casi treinta segundos. */
export async function comprobarSesion(): Promise<EstadoSesionRemota> {
  const { data, error } = await clienteSupabase().auth.getSession();
  const usuario = data.session?.user;
  if (usuario !== undefined && usuario !== null) {
    return { tipo: 'vigente', usuario: { id: usuario.id, correo: usuario.email ?? '' } };
  }
  return { tipo: sinRespuesta(error) ? 'sinRespuesta' : 'cerrada' };
}

/** Usuario de la sesión guardada, o null si no hay ninguna. */
export async function sesionActual(): Promise<UsuarioSesion | null> {
  const { data } = await clienteSupabase().auth.getSession();
  const usuario = data.session?.user;
  if (usuario === undefined || usuario === null) {
    return null;
  }
  return { id: usuario.id, correo: usuario.email ?? '' };
}

/**
 * Token de acceso vigente. El SDK lo refresca solo si está a punto de
 * caducar, así que esto es lo que debe llamar la capa REST antes de cada
 * petición.
 *
 * Que no se pueda refrescar por falta de red es un problema de red, no de
 * sesión: decirle a alguien en el metro que su sesión ha caducado es mentira.
 */
export async function tokenAcceso(): Promise<string | null> {
  const { data, error } = await clienteSupabase().auth.getSession();
  const token = data.session?.access_token ?? null;
  if (token === null && sinRespuesta(error)) {
    throw new ErrorApp({
      codigo: 'RED_NO_DISPONIBLE',
      categoria: 'conectividad',
      claveMensaje: 'errores.sinConexion',
      puedeReintentarse: true,
    });
  }
  return token;
}
