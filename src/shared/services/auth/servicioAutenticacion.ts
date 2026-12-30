// Autenticación contra Supabase.
//
// Servicio único: ningún módulo llama al SDK por su cuenta. Aquí solo se
// gestiona **la identidad**, nunca las claves de cifrado.
//
// Por aquí **no pasa la contraseña**, sino el secreto que sale de ella. La
// persona escribe una sola, que abre las dos cosas: si se le diera al servidor
// tal cual, podría abrir también el contenido (ver `contrasena.ts`).
import { z } from 'zod';

import { ErrorApp } from '@shared/errores/erroresApp';
import { generarBytesAleatorios } from '@shared/services/crypto/aleatoriedad';
import { aBase64 } from '@shared/services/crypto/codificacion';
import type { SecretoDeAcceso } from '@shared/services/crypto/contrasena';
import type { UsuarioSesion } from '@shared/state/estadoSesion';

import { almacenamientoSesionSegura } from '../supabase/almacenamientoSesion';
import {
  claveDeSesion,
  clienteDeUnSoloUso,
  clienteSupabase,
  soltarClienteSupabase,
} from '../supabase/clienteSupabase';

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

export function traducir(error: ErrorProveedor, porDefecto = 'errores.autenticacion'): ErrorApp {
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

/** Lo que hace falta de una sesión guardada para cerrarla en el servidor. */
const esquemaDeSesion = z.object({
  access_token: z.string(),
  refresh_token: z.string(),
  /** En segundos. */
  expires_at: z.number().optional(),
});
type SesionGuardada = z.infer<typeof esquemaDeSesion>;

async function sesionGuardada(): Promise<SesionGuardada | null> {
  try {
    const bruto = await almacenamientoSesionSegura.getItem(claveDeSesion());
    return bruto === null ? null : (esquemaDeSesion.safeParse(JSON.parse(bruto)).data ?? null);
  } catch {
    return null;
  }
}

/**
 * Cierra la sesión de este teléfono, aquí y en el servidor.
 *
 * **Solo la de este teléfono.** El SDK, si no se le dice nada, cierra todas las de la
 * persona: salir de una tableta prestada la echaba también de su propio móvil.
 *
 * No toca la clave maestra, que se queda en el almacén seguro de este teléfono.
 * Es lo que permite cambiar la contraseña sin perder nada a quien la olvide.
 * Para borrar también las claves de este dispositivo está `olvidarDispositivo()`
 * del servicio de claves.
 *
 * **Primero se quita de aquí y después se avisa al servidor**, con el token que se acaba de
 * leer y un cliente que solo vive en memoria. Al revés, quien cerraba la aplicación
 * mientras se esperaba seguía dentro al volver; y una respuesta que llegara tarde borraba
 * la sesión de quien hubiera entrado después.
 *
 * Falla si el servidor no lo confirma en unos segundos. En el teléfono ya está hecho.
 */
export async function cerrarSesion(): Promise<void> {
  const guardada = await sesionGuardada();
  soltarClienteSupabase();
  await almacenamientoSesionSegura.removeItem(claveDeSesion());
  if (guardada === null) return;

  // Sin red y con el token caducado el SDK reintenta casi treinta segundos, y salir no
  // puede depender de la cobertura. Si contesta después, tanto mejor: ya no hace nada aquí.
  let reloj: ReturnType<typeof setTimeout> | undefined;
  const tope = new Promise<ErrorProveedor>((resolver) => {
    reloj = setTimeout(() => resolver({}), ESPERA_MAXIMA_AL_SALIR_MS);
  });
  try {
    const error = await Promise.race([cerrarEnElServidor(guardada), tope]);
    if (error !== null) throw traducir(error);
  } finally {
    clearTimeout(reloj);
  }
}

async function cerrarEnElServidor(guardada: SesionGuardada): Promise<ErrorProveedor | null> {
  const { auth } = clienteDeUnSoloUso();
  let token = guardada.access_token;
  if (guardada.expires_at !== undefined && guardada.expires_at * 1000 <= Date.now()) {
    // Con uno caducado el servidor no cierra nada, y el de renovar seguiría valiendo para
    // quien lo hubiera copiado.
    const { data, error } = await auth.refreshSession({ refresh_token: guardada.refresh_token });
    if (error !== null) return yaEstabaCerrada(error) ? null : error;
    if (data.session === null) return null;
    token = data.session.access_token;
  }
  const { error } = await auth.admin.signOut(token, 'local');
  return error === null || yaEstabaCerrada(error) ? null : error;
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

/** El cliente de `clienteDeUnSoloUso`, con la sesión que ha abierto un código. */
type SesionDeUnCodigo = ReturnType<typeof clienteDeUnSoloUso>['auth'];

/** Devuelve el error, si no ha podido. */
async function ponerLaNueva(
  auth: SesionDeUnCodigo,
  nueva: SecretoDeAcceso,
  actual?: SecretoDeAcceso,
): Promise<ErrorProveedor | null> {
  const { error } = await auth.updateUser({
    password: nueva,
    ...(actual === undefined ? {} : { current_password: actual }),
    // Todavía no hay sobre que vaya con ella. Es para que los teléfonos en los que se
    // escribió la de antes sepan que ya no es esa.
    data: { [MARCA]: aBase64(generarBytesAleatorios(24)) },
  });
  // Si ya es esa, no hay nada que cambiar. Puede ser la de siempre, o que
  // el intento anterior llegara y su respuesta se perdiera por el camino.
  return error?.code === 'same_password' ? null : error;
}

/** El correo ya está confirmado. La sesión que abrió el código solo vive aquí, en memoria. */
export interface AltaConfirmada {
  /** Se puede repetir si falla. Al terminar, cierra esa sesión. */
  readonly ponerContrasena: (secreto: SecretoDeAcceso) => Promise<void>;
  /** La cierra sin haber terminado. No falla. */
  readonly cerrar: () => Promise<void>;
}

/**
 * Canjea el código que confirma el correo de una cuenta nueva. Solo sirve una vez.
 *
 * Es un código y no un enlace por lo mismo que en `pedirCodigoDeRecuperacion`. La sesión que
 * abre no es la de la aplicación: a la cuenta se entra después, por el camino de siempre.
 *
 * **Falta poner la contraseña de quien tiene el código.** Al volver a darse de alta con un
 * correo sin confirmar, el servidor manda otro código pero se queda con la primera
 * contraseña. Quien empezó ayer con otra no podría entrar; y si la primera la puso alguien
 * que no es el dueño del correo, le quedaría abierta la cuenta. Va aparte para poder
 * repetirlo si se corta: el código ya no se puede volver a canjear.
 */
export async function confirmarAlta(parametros: {
  readonly correo: string;
  readonly codigo: string;
}): Promise<AltaConfirmada> {
  const { auth } = clienteDeUnSoloUso();
  const { data, error } = await auth.verifyOtp({
    email: parametros.correo,
    token: parametros.codigo,
    type: 'email',
  });
  if (error !== null) throw traducir(error, 'errores.generico');
  if (data.session === null) throw errorAutenticacion('SESION_NO_EMITIDA', 'errores.generico');

  const cerrar = async (): Promise<void> => {
    await auth.signOut({ scope: 'local' }).catch(() => undefined);
  };
  return {
    async ponerContrasena(secreto) {
      // También como la de ahora, que casi siempre lo es. Si el proyecto la pide para
      // cambiarla, sin ella rechazaría a todo el mundo antes de ver que es la misma.
      const alPonerla = await ponerLaNueva(auth, secreto, secreto);
      if (alPonerla !== null) {
        throw esDefinitivo(alPonerla)
          ? errorAutenticacion(
              'CONTRASENA_SIN_PONER',
              'autenticacion.confirmarCorreo.faltaContrasena',
            )
          : traducir(alPonerla, 'errores.generico');
      }
      await cerrar();
    },
    cerrar,
  };
}

/**
 * Pide otro código para confirmar una cuenta nueva.
 *
 * Tampoco dice si la hay: pedirlo muy seguido solo da error cuando existe y está sin
 * confirmar. Y el código anterior sigue sirviendo.
 */
export async function pedirOtroCodigoDeAlta(correo: string): Promise<void> {
  const { error } = await clienteDeUnSoloUso().auth.resend({ type: 'signup', email: correo });
  if (error !== null && error.code !== 'over_email_send_rate_limit') {
    throw traducir(error, 'errores.generico');
  }
}

/**
 * Cambia la contraseña de quien está dentro. Cierra sus demás sesiones.
 *
 * La `marca` se guarda **en la misma operación que la contraseña**: o están las
 * dos o no está ninguna. Es lo que permite saber si el cambio llegó cuando lo que
 * se pierde por el camino es la respuesta. No es secreta y no dice nada de nadie.
 *
 * `noSeSabe` es que tampoco se pudo preguntar. Se resuelve más tarde con
 * `marcaDeLaContrasena`.
 *
 * Sin `actual` es la primera: quien ha entrado con Google o con Apple todavía no tiene
 * ninguna, o nunca llegó a usarla.
 */
export async function cambiarContrasena(parametros: {
  readonly actual: SecretoDeAcceso | null;
  readonly nueva: SecretoDeAcceso;
  readonly marca: string;
}): Promise<'cambiada' | 'noSeSabe'> {
  const { error } = await clienteSupabase().auth.updateUser({
    password: parametros.nueva,
    // Solo la mira si el proyecto lo exige. Mandarla siempre evita que activar
    // esa opción en el panel deje a todo el mundo sin poder cambiarla.
    ...(parametros.actual === null ? {} : { current_password: parametros.actual }),
    data: { [MARCA]: parametros.marca },
  });
  if (error === null) return 'cambiada';
  // Un intento anterior la puso y se cortó después. Lo que se quería ya está hecho.
  if (parametros.actual === null && error.code === 'same_password') return 'cambiada';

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

/** Además, repetirlo daría lo mismo. No es así si solo ha tardado o se ha pedido demasiado. */
const esDefinitivo = (error: ErrorProveedor): boolean =>
  laRechazo(error) && error.status !== 408 && error.status !== 429;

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
      const alCambiar = await ponerLaNueva(auth, nueva);
      if (alCambiar !== null) throw traducir(alCambiar, 'errores.generico');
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

const yaEstabaCerrada = ({ status }: ErrorProveedor): boolean => RECHAZOS.has(status ?? 0);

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

export interface UsuarioGuardado extends UsuarioSesion {
  /** En esta cuenta se ha entrado alguna vez con Google o con Apple. */
  readonly porPuerta?: true;
}

/** Usuario de la sesión guardada, o null si no hay ninguna. */
export async function sesionActual(): Promise<UsuarioGuardado | null> {
  const { data } = await clienteSupabase().auth.getSession();
  const usuario = data.session?.user;
  if (usuario === undefined || usuario === null) {
    return null;
  }
  const proveedores: unknown = usuario.app_metadata?.providers;
  const porPuerta =
    Array.isArray(proveedores) && proveedores.some((cual) => cual === 'google' || cual === 'apple');
  return { id: usuario.id, correo: usuario.email ?? '', ...(porPuerta ? { porPuerta } : {}) };
}

/**
 * Token de acceso vigente. El SDK lo refresca solo si está a punto de
 * caducar, así que esto es lo que debe llamar la capa REST antes de cada
 * petición.
 *
 * `usuarioId` es de quién tiene que ser. Con la sesión de otra persona guardada es como si
 * no hubiera ninguna: algo que empezó antes de que una saliera y otra entrara no puede
 * terminar en la cuenta equivocada. Solo se omite para lo que es igual para todo el mundo.
 *
 * Que no se pueda refrescar por falta de red es un problema de red, no de
 * sesión: decirle a alguien en el metro que su sesión ha caducado es mentira.
 */
export async function tokenAcceso(usuarioId?: string): Promise<string | null> {
  const { data, error } = await clienteSupabase().auth.getSession();
  const { session } = data;
  if (session === null) {
    if (!sinRespuesta(error)) return null;
    throw new ErrorApp({
      codigo: 'RED_NO_DISPONIBLE',
      categoria: 'conectividad',
      claveMensaje: 'errores.sinConexion',
      puedeReintentarse: true,
    });
  }
  return usuarioId === undefined || session.user.id === usuarioId ? session.access_token : null;
}
