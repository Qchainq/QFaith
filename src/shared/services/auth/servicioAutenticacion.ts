// Autenticación contra Supabase.
//
// Servicio único: ningún módulo llama al SDK por su cuenta. Aquí solo se
// gestiona **la identidad**, nunca las claves de cifrado.
//
// Por aquí **no pasa la contraseña**, sino el secreto que sale de ella. La
// persona escribe una sola, que abre las dos cosas: si se le diera al servidor
// tal cual, podría abrir también el contenido (ver `contrasena.ts`).
import { ErrorApp } from '@shared/errores/erroresApp';
import type { SecretoDeAcceso } from '@shared/services/crypto/contrasena';
import type { UsuarioSesion } from '@shared/state/estadoSesion';

import { almacenamientoSesionSegura } from '../supabase/almacenamientoSesion';
import { claveDeSesion, clienteDeUnSoloUso, clienteSupabase } from '../supabase/clienteSupabase';

export interface CredencialesDeAcceso {
  readonly correo: string;
  readonly secreto: SecretoDeAcceso;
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
  readonly status?: number | undefined;
}

function traducir(error: ErrorProveedor, porDefecto = 'errores.autenticacion'): ErrorApp {
  // Sin red, el SDK devuelve un error sin código y con estado 0. Decirle a
  // quien está en un túnel que su sesión ha caducado es mentira.
  if (error.status === 0) {
    return new ErrorApp({
      codigo: 'RED_NO_DISPONIBLE',
      categoria: 'conectividad',
      claveMensaje: 'errores.cuenta.sinConexion',
      puedeReintentarse: true,
    });
  }
  if (error.status !== undefined && error.status >= 500) {
    return new ErrorApp({
      codigo: 'SERVICIO_NO_DISPONIBLE',
      categoria: 'servidor',
      claveMensaje: 'errores.servidor',
      puedeReintentarse: true,
    });
  }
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
    case 'otp_expired':
      // El servidor usa el mismo para uno mal escrito que para uno caducado.
      return errorAutenticacion('CODIGO_NO_VALIDO', 'errores.cuenta.codigoNoValido');
    case 'email_address_invalid':
      return errorAutenticacion('CORREO_NO_VALIDO', 'autenticacion.correoInvalido');
    case 'email_address_not_authorized':
      return errorAutenticacion('CORREO_SIN_CONFIGURAR', 'errores.cuenta.correoNoEnviado');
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
        porDefecto,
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

export async function registrar(credenciales: CredencialesDeAcceso): Promise<ResultadoAcceso> {
  const { data, error } = await clienteSupabase().auth.signUp({
    email: credenciales.correo,
    password: credenciales.secreto,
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

export async function iniciarSesion(credenciales: CredencialesDeAcceso): Promise<ResultadoAcceso> {
  const { data, error } = await clienteSupabase().auth.signInWithPassword({
    email: credenciales.correo,
    password: credenciales.secreto,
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
 * No toca la clave maestra, que se queda en el almacén seguro de este teléfono.
 * Es lo que permite cambiar la contraseña sin perder nada a quien la olvide.
 * Para borrar también las claves de este dispositivo está `olvidarDispositivo()`
 * del servicio de claves.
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
 * Pide que se envíe un código para elegir contraseña nueva.
 *
 * Es un código y no un enlace a propósito. Un enlace tendría que abrir la
 * aplicación con `agendadelider://`, y en Android cualquier otra puede registrar ese
 * mismo nombre y quedarse con la sesión que lleva dentro.
 *
 * No dice si la cuenta existe: el servidor contesta lo mismo en los dos casos.
 * La única diferencia sería pedirlo dos veces seguidas, que solo da error
 * cuando la hay; por eso ese error no se cuenta como tal. Y además el código
 * anterior sigue sirviendo.
 */
export async function pedirCodigoDeRecuperacion(correo: string): Promise<void> {
  const { error } = await clienteDeUnSoloUso().auth.resetPasswordForEmail(correo);
  if (error !== null && error.code !== 'over_email_send_rate_limit') {
    throw traducir(error, 'errores.generico');
  }
}

/** Dónde se apunta, en los datos de la cuenta, qué sobre va con la contraseña. */
const MARCA = 'sobre';

/**
 * Cambia la contraseña de quien está dentro. Cierra sus demás sesiones.
 *
 * La `marca` se guarda **en la misma operación que la contraseña**: o están las
 * dos o no está ninguna. Es lo que permite saber si el cambio llegó cuando lo que
 * se pierde por el camino es la respuesta. No es secreta y no dice nada de nadie.
 *
 * `noSeSabe` es que tampoco se pudo preguntar. Se resuelve más tarde con
 * `marcaDeLaContrasena`.
 */
export async function cambiarContrasena(parametros: {
  readonly actual: SecretoDeAcceso;
  readonly nueva: SecretoDeAcceso;
  readonly marca: string;
}): Promise<'cambiada' | 'noSeSabe'> {
  const { error } = await clienteSupabase().auth.updateUser({
    password: parametros.nueva,
    // Solo la mira si el proyecto lo exige. Mandarla siempre evita que activar
    // esa opción en el panel deje a todo el mundo sin poder cambiarla.
    current_password: parametros.actual,
    data: { [MARCA]: parametros.marca },
  });
  if (error === null) return 'cambiada';

  if (!laRechazo(error)) {
    const enVigor = await marcaDeLaContrasena().catch(() => undefined);
    if (enVigor === undefined) return 'noSeSabe';
    if (enVigor === parametros.marca) return 'cambiada';
  }
  throw traducir(error, 'errores.generico');
}

/** El servidor ha contestado que no. Sin esto no se sabe si llegó a hacerse. */
const laRechazo = ({ status }: ErrorProveedor): boolean =>
  status !== undefined && status >= 400 && status < 500;

export interface CuentaEnVigor {
  readonly correo: string;
  /** La que se guardó con la contraseña que vale ahora. */
  readonly marca: string | null;
}

/** Cómo está la cuenta, preguntando al servidor. */
export async function cuentaEnVigor(): Promise<CuentaEnVigor> {
  const { data, error } = await clienteSupabase().auth.getUser();
  if (error !== null) throw traducir(error);
  const marca: unknown = data.user.user_metadata[MARCA];
  return { correo: data.user.email ?? '', marca: typeof marca === 'string' ? marca : null };
}

export async function marcaDeLaContrasena(): Promise<string | null> {
  return (await cuentaEnVigor()).marca;
}

/** ¿Es ya este, aunque se perdiera la respuesta que lo decía? */
async function yaEsElCorreo(correo: string): Promise<boolean> {
  const cuenta = await cuentaEnVigor().catch(() => null);
  return cuenta?.correo === correo;
}

/**
 * Pide cambiar el correo con el que se entra.
 *
 * No cambia nada todavía: el servidor manda un código al nuevo y, si el proyecto
 * lo pide así, otro al de ahora. Es `confirmado` cuando el proyecto no comprueba
 * los correos.
 */
export async function pedirCambioDeCorreo(nuevo: string): Promise<'porConfirmar' | 'confirmado'> {
  const { data, error } = await clienteSupabase().auth.updateUser({ email: nuevo });
  if (error === null) return data.user.email === nuevo ? 'confirmado' : 'porConfirmar';
  if (!laRechazo(error) && (await yaEsElCorreo(nuevo))) return 'confirmado';
  throw traducir(error, 'errores.generico');
}

/**
 * Canjea el código que llegó a `direccion`.
 *
 * `faltaElOtro`: vale, pero el proyecto pide también el del otro correo.
 */
export async function confirmarCambioDeCorreo(parametros: {
  readonly direccion: string;
  readonly codigo: string;
  readonly nuevo: string;
}): Promise<'confirmado' | 'faltaElOtro'> {
  const { data, error } = await clienteSupabase().auth.verifyOtp({
    email: parametros.direccion,
    token: parametros.codigo,
    type: 'email_change',
  });
  if (error === null) return data.session === null ? 'faltaElOtro' : 'confirmado';
  // Un código gastado se rechaza igual que uno malo. Si el intento de antes llegó
  // y lo que se perdió fue la respuesta, aquí no hay nada mal.
  if (await yaEsElCorreo(parametros.nuevo)) return 'confirmado';
  throw traducir(error, 'errores.generico');
}

export interface RecuperacionAbierta {
  /** Se puede repetir si falla: el código ya está canjeado. */
  readonly cambiarContrasena: (nueva: SecretoDeAcceso) => Promise<void>;
}

/** Canjea el código. Solo sirve una vez. */
export async function canjearCodigoDeRecuperacion(parametros: {
  readonly correo: string;
  readonly codigo: string;
}): Promise<RecuperacionAbierta> {
  const { auth } = clienteDeUnSoloUso();
  const { data, error } = await auth.verifyOtp({
    email: parametros.correo,
    token: parametros.codigo,
    type: 'recovery',
  });
  if (error !== null) throw traducir(error, 'errores.generico');
  if (data.session === null) throw errorAutenticacion('SESION_NO_EMITIDA', 'errores.generico');

  return {
    async cambiarContrasena(nueva) {
      const { error: alCambiar } = await auth.updateUser({ password: nueva });
      // Si ya es esa, no hay nada que cambiar. Puede ser la de siempre, o que
      // el intento anterior llegara y su respuesta se perdiera por el camino.
      if (alCambiar !== null && alCambiar.code !== 'same_password') {
        throw traducir(alCambiar, 'errores.generico');
      }
      // Quien cambia la contraseña porque otra persona la sabía espera que esa
      // persona se quede fuera. El servidor ya cierra las demás al cambiarla;
      // esto cubre el caso de que fuera la misma, y cierra también esta.
      await auth.signOut({ scope: 'global' }).catch(() => undefined);
    },
  };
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
