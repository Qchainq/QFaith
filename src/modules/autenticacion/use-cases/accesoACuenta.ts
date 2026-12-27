// Casos de uso del acceso a la cuenta.
//
// La pantalla no habla con repositorios ni con servicios de infraestructura
// (invariante 10): llama aquí. Y aquí se junta lo que en QFaith son dos cosas
// separadas a propósito:
//
//   · La **identidad**, que vive en el servidor y se abre con la contraseña.
//   · Las **claves**, que viven en el dispositivo y no se derivan de la
//     contraseña. Cambiarla no descifra ni pierde nada, y quien se hiciera
//     con ella vería sobres cerrados.
//
// El orden importa. Al crear una cuenta, las claves se generan **después** de
// tener sesión: si el servidor rechaza el alta a mitad, no queda una clave
// maestra huérfana en el dispositivo apuntando a una cuenta que no existe.
import { ErrorApp } from '@shared/errores/erroresApp';
import {
  borrarCuentaLocal,
  guardarCuentaLocal,
  leerCuentaLocal,
} from '@shared/services/auth/cuentaLocal';
import { recordarEliminacion } from '@shared/services/auth/eliminacionesPedidas';
import {
  cerrarSesion as cerrarSesionRemota,
  comprobarSesion,
  iniciarSesion as iniciarSesionRemota,
  registrar,
  sesionActual,
  tokenAcceso,
  type Credenciales,
} from '@shared/services/auth/servicioAutenticacion';
import {
  bloquear,
  bloquearTemporalmente,
  crearClavesQueFaltan,
  desbloquear,
  incorporarSobres,
  inicializarCuenta,
  olvidarDispositivo,
  reabrir,
  restaurarConFrase,
  type SobreClavePersistido,
} from '@shared/services/keys/servicioClaves';
import {
  descargarMaterialCuenta,
  subirMaterialCuenta,
  subirSobresDeClave,
} from '@shared/services/supabase/repositorioClaves';
import {
  asegurarDispositivo,
  identificadorDeInstalacion,
  type Plataforma,
} from '@shared/services/supabase/repositorioDispositivos';
import { crearRepositorioPerfil } from '@shared/services/supabase/repositorioPerfil';
import { crearClienteRest, type ClienteRest } from '@shared/services/supabase/rest';
import { leerAjustesBloqueo } from '@shared/services/seguridad/ajustesBloqueo';
import { pideIdentificarseAlAbrir } from '@shared/services/seguridad/bloqueoAutomatico';
import type { UsuarioSesion } from '@shared/state/estadoSesion';

/**
 * Qué debe hacer la interfaz a continuación.
 *
 * `mostrarFrase` solo aparece al crear una cuenta: es la única vez que la
 * frase existe fuera de la cabeza del usuario, y no se puede volver a
 * consultar.
 */
export type SiguientePaso =
  | {
      readonly tipo: 'listo';
      readonly usuario: UsuarioSesion;
      /** UUID del dispositivo, que la sincronización necesita para atribuir cambios. */
      readonly dispositivoId: string;
      /** Se abrió con lo que hay en el teléfono; falta `confirmarCuenta`. */
      readonly porConfirmar?: true;
    }
  | {
      readonly tipo: 'mostrarFrase';
      readonly usuario: UsuarioSesion;
      readonly frase: string;
      readonly dispositivoId: string;
    }
  | { readonly tipo: 'restaurarConFrase'; readonly usuario: UsuarioSesion }
  /** Hay cuenta, pero antes de abrir nada tiene que identificarse. */
  | { readonly tipo: 'bloqueada'; readonly usuario: UsuarioSesion }
  | { readonly tipo: 'confirmarCorreo' }
  | { readonly tipo: 'sinSesion' };

export interface DependenciasAcceso {
  readonly plataforma: Plataforma;
  /** Inyectable para las pruebas. */
  readonly rest?: ClienteRest;
}

function clienteDe(dependencias: DependenciasAcceso): ClienteRest {
  return dependencias.rest ?? crearClienteRest({ proveerToken: tokenAcceso });
}

function errorAcceso(codigo: string, claveMensaje: string): ErrorApp {
  return new ErrorApp({
    codigo,
    categoria: 'autenticacion',
    claveMensaje,
    puedeReintentarse: false,
  });
}

/**
 * Deja la cuenta lista para abrirse sin conexión la próxima vez.
 *
 * Un fallo no impide entrar: solo significa que el siguiente arranque volverá
 * a necesitar la red.
 */
async function recordarCuenta(
  usuario: UsuarioSesion,
  dispositivoId: string,
  sobres: readonly SobreClavePersistido[],
): Promise<void> {
  await guardarCuentaLocal({ usuario, dispositivoId, sobres }).catch(() => undefined);
}

/** Da de alta el dispositivo y devuelve el UUID con el que sincronizará. */
export async function registrarDispositivo(
  dependencias: DependenciasAcceso,
  usuarioId: string,
): Promise<string> {
  return asegurarDispositivo({
    rest: clienteDe(dependencias),
    usuarioId,
    identificadorPublico: await identificadorDeInstalacion(),
    plataforma: dependencias.plataforma,
  });
}

/**
 * Crea una cuenta nueva.
 *
 * Si el proyecto exige confirmar el correo, no hay sesión y no se puede
 * continuar: sin token no se pueden subir los sobres, y generar las claves
 * aquí dejaría al usuario con una cuenta que no puede recuperar.
 */
export async function crearCuenta(
  dependencias: DependenciasAcceso,
  credenciales: Credenciales,
): Promise<SiguientePaso> {
  const alta = await registrar(credenciales);
  if (!alta.conSesion) {
    return { tipo: 'confirmarCorreo' };
  }

  return estrenarCuenta(dependencias, alta.usuario, { aMedias: false });
}

/**
 * Da a una cuenta sus primeras claves y su frase.
 *
 * Normalmente al crearla, pero no siempre: quien tiene que confirmar el correo
 * no puede hasta que vuelve, y un alta puede cortarse a medias. Antes, esas
 * cuentas entraban y se quedaban en una pantalla que pedía 24 palabras que
 * nunca habían existido.
 */
async function estrenarCuenta(
  dependencias: DependenciasAcceso,
  usuario: UsuarioSesion,
  { aMedias }: { readonly aMedias: boolean },
): Promise<SiguientePaso> {
  const rest = clienteDe(dependencias);
  // Lo primero, porque puede fallar. Después de subir las claves ya no puede
  // haber nada que se interponga entre la persona y su frase: la próxima vez se
  // entraría sin verla, y nadie sabría que esa cuenta no se puede recuperar.
  const dispositivoId = await registrarDispositivo(dependencias, usuario.id);
  const material = await inicializarCuenta({ usuarioId: usuario.id });

  try {
    await subirMaterialCuenta({
      rest,
      usuarioId: usuario.id,
      sobresClaves: material.sobresClaves,
      sobreRecuperacion: material.sobreRecuperacion,
      sustituyeRecuperacion: aMedias,
    });
  } catch (causa) {
    if (!(await llegaron(rest, material.sobresClaves))) {
      // Sin material en el servidor, la cuenta no se podría recuperar en otro
      // dispositivo. Es mejor deshacer las claves locales y que el usuario lo
      // intente otra vez que dejarle una cuenta a medias sin saberlo.
      await olvidarDispositivo();
      throw causa;
    }
  }

  await recordarCuenta(usuario, dispositivoId, material.sobresClaves);
  return { tipo: 'mostrarFrase', usuario, frase: material.fraseRecuperacion, dispositivoId };
}

/**
 * ¿Están estas claves en el servidor, aunque subirlas diera error?
 *
 * Pasa cuando la petición llega y lo que se pierde es la respuesta. Olvidarlas
 * entonces dejaría la cuenta cerrada con unas claves que ya no tiene nadie.
 */
async function llegaron(
  rest: ClienteRest,
  sobres: readonly SobreClavePersistido[],
): Promise<boolean> {
  try {
    const { sobresClaves } = await descargarMaterialCuenta({ rest });
    const enElServidor = new Set(sobresClaves.map((sobre) => sobre.keyId));
    return sobres.every((sobre) => enElServidor.has(sobre.keyId));
  } catch {
    return false;
  }
}

/**
 * Entra con una cuenta existente.
 *
 * Si este dispositivo ya tiene la clave maestra, se desbloquea sin más. Si no
 * la tiene —instalación nueva, o el usuario cerró sesión y olvidó el
 * dispositivo— hace falta la frase: es el único camino por el que la clave
 * puede llegar aquí sin pasar en claro por el servidor.
 */
export async function entrarConCuenta(
  dependencias: DependenciasAcceso,
  credenciales: Credenciales,
): Promise<SiguientePaso> {
  const acceso = await iniciarSesionRemota(credenciales);
  const rest = clienteDe(dependencias);

  const material = await descargarMaterialCuenta({ rest });
  if (material.porEstrenar) {
    return estrenarCuenta(dependencias, acceso.usuario, {
      aMedias: material.sobreRecuperacion !== null,
    });
  }
  const abierta = await desbloquear(acceso.usuario.id, material.sobresClaves);
  const nuevos = abierta ? await completarDominios(rest, acceso.usuario.id) : [];

  const dispositivoId = await registrarDispositivo(dependencias, acceso.usuario.id);
  if (abierta) {
    await recordarCuenta(acceso.usuario, dispositivoId, [...material.sobresClaves, ...nuevos]);
  }

  return abierta
    ? { tipo: 'listo', usuario: acceso.usuario, dispositivoId }
    : { tipo: 'restaurarConFrase', usuario: acceso.usuario };
}

/** Restaura las claves en este dispositivo a partir de la frase. */
export async function restaurarCuenta(
  dependencias: DependenciasAcceso,
  frase: string,
): Promise<SiguientePaso> {
  const usuario = await sesionActual();
  if (usuario === null) {
    return { tipo: 'sinSesion' };
  }

  const material = await descargarMaterialCuenta({ rest: clienteDe(dependencias) });
  if (material.sobreRecuperacion === null) {
    throw errorAcceso('SIN_CONFIGURACION_RECUPERACION', 'errores.cifrado.recuperacionFallida');
  }

  await restaurarConFrase({
    usuarioId: usuario.id,
    frase,
    sobreRecuperacion: material.sobreRecuperacion,
    sobresClaves: material.sobresClaves,
  });

  const dispositivoId = await registrarDispositivo(dependencias, usuario.id);
  const nuevos = await completarDominios(clienteDe(dependencias), usuario.id);
  await recordarCuenta(usuario, dispositivoId, [...material.sobresClaves, ...nuevos]);
  return { tipo: 'listo', usuario, dispositivoId };
}

/**
 * Da a la cuenta las claves de los módulos que no existían cuando se creó.
 *
 * QFaith añade módulos con el tiempo y cada uno cifra con su propia clave. Las
 * que falten se crean aquí, y **no se usan hasta que el servidor las tiene**:
 * una clave que solo vive en la memoria de un teléfono se pierde al cerrarlo,
 * y con ella todo lo que se hubiera escrito.
 *
 * Un fallo al subir no impide entrar. Ese módulo se queda sin clave hasta que
 * haya conexión, y los demás funcionan igual; cortar el acceso a la cuenta
 * entera por esto sería peor que el problema.
 *
 * Solo se puede llamar **después de descargar lo que tiene el servidor**. Dos
 * dispositivos que estrenaran un módulo cada uno por su cuenta crearían dos
 * claves distintas para lo mismo, y uno no leería lo del otro.
 */
async function completarDominios(
  rest: ClienteRest,
  usuarioId: string,
): Promise<readonly SobreClavePersistido[]> {
  try {
    const nuevos = crearClavesQueFaltan();
    if (nuevos.length === 0) return nuevos;
    await subirSobresDeClave({ rest, usuarioId, sobresClaves: nuevos });
    incorporarSobres(nuevos);
    return nuevos;
  } catch {
    // Nunca se registra qué dominio falló: diría qué módulos usa la persona
    // (invariante 2).
    return [];
  }
}

/**
 * Decide a dónde ir al abrir la aplicación.
 *
 * **Se abre con lo que hay en el teléfono y no se espera a la red**
 * (invariante 4). Quien recibe `porConfirmar` llama después, con el contenido
 * ya en pantalla, a `confirmarCuenta`. Solo se pregunta al servidor si aquí no
 * hay con qué abrir: una instalación nueva, o la clave maestra perdida.
 *
 * No pide la contraseña si ya hay sesión guardada: lo que falta comprobar es
 * si el contenido privado se puede descifrar en este dispositivo.
 *
 * Con el bloqueo puesto se detiene **antes de abrir las claves**: pedir la
 * huella con el contenido ya descifrado sería solo una cortina. Quien ya se ha
 * identificado vuelve a llamar con `identificado`.
 */
export async function reanudarSesion(
  dependencias: DependenciasAcceso,
  { identificado = false }: { readonly identificado?: boolean } = {},
): Promise<SiguientePaso> {
  const pideIdentificarse = async (usuarioId: string): Promise<boolean> =>
    !identificado && pideIdentificarseAlAbrir(await leerAjustesBloqueo(usuarioId));

  const local = await leerCuentaLocal();
  if (local !== null) {
    const { usuario, dispositivoId, sobres } = local;
    if (await pideIdentificarse(usuario.id)) {
      return { tipo: 'bloqueada', usuario };
    }
    if (await desbloquear(usuario.id, sobres)) {
      return { tipo: 'listo', usuario, dispositivoId, porConfirmar: true };
    }
  }

  // Desde aquí manda la sesión del servidor, también sobre de quién es la
  // cuenta: la copia que no se ha podido abrir puede ser de otra persona.
  const usuario = await sesionActual();
  if (usuario === null) {
    return { tipo: 'sinSesion' };
  }
  if (await pideIdentificarse(usuario.id)) {
    return { tipo: 'bloqueada', usuario };
  }

  const rest = clienteDe(dependencias);
  const material = await descargarMaterialCuenta({ rest });
  if (material.porEstrenar) {
    return estrenarCuenta(dependencias, usuario, {
      aMedias: material.sobreRecuperacion !== null,
    });
  }
  const abierta = await desbloquear(usuario.id, material.sobresClaves);
  if (!abierta) {
    return { tipo: 'restaurarConFrase', usuario };
  }
  const nuevos = await completarDominios(rest, usuario.id);

  const dispositivoId = await registrarDispositivo(dependencias, usuario.id);
  await recordarCuenta(usuario, dispositivoId, [...material.sobresClaves, ...nuevos]);
  return { tipo: 'listo', usuario, dispositivoId };
}

/**
 * Apunta si esta cuenta tiene una eliminación en marcha, aunque se pidiera
 * desde otro dispositivo.
 *
 * Va **después** de dar de alta el dispositivo. El token sigue valiendo un
 * rato cuando la cuenta ya se ha borrado, y entonces «no hay ninguna pendiente»
 * es verdad y significa lo contrario; darlo de alta falla en ese caso, así que
 * llegar aquí demuestra que la cuenta existe.
 */
async function anotarEliminacion(rest: ClienteRest, usuarioId: string): Promise<void> {
  try {
    const pendiente = await crearRepositorioPerfil(rest).eliminacionPendiente(usuarioId);
    await recordarEliminacion(usuarioId, pendiente?.id ?? null);
  } catch {
    // Se vuelve a mirar la próxima vez que se abra.
  }
}

/**
 * Comprueba con el servidor una cuenta que se abrió sin preguntarle.
 *
 * Va por detrás, con el contenido ya en pantalla. Devuelve `cerrada` solo si
 * el servidor **dice** que la sesión no vale: es como se cierra desde lejos la
 * de un teléfono perdido, y quien llama tiene que echar a quien esté dentro.
 * No tener red, o que algo falle a medias, no es motivo para echar a nadie;
 * quien llama lo reintenta.
 */
export async function confirmarCuenta(
  dependencias: DependenciasAcceso,
  usuario: UsuarioSesion,
): Promise<'alDia' | 'sinRespuesta' | 'cerrada'> {
  try {
    const sesion = await comprobarSesion();
    if (sesion.tipo === 'sinRespuesta') return 'sinRespuesta';
    if (sesion.tipo === 'cerrada' || sesion.usuario.id !== usuario.id) return 'cerrada';

    const rest = clienteDe(dependencias);
    const material = await descargarMaterialCuenta({ rest });
    incorporarSobres(material.sobresClaves);
    const nuevos = await completarDominios(rest, usuario.id);

    // Volver a darlo de alta es idempotente y además refresca `last_seen_at`,
    // que es lo que permite al usuario reconocer sus dispositivos activos.
    const dispositivoId = await registrarDispositivo(dependencias, usuario.id);
    await anotarEliminacion(rest, usuario.id);

    // Si mientras tanto cerró sesión, la copia ya no está, y volver a
    // escribirla le dejaría la cuenta abierta en el próximo arranque.
    const copia = await leerCuentaLocal();
    if (copia?.usuario.id === usuario.id) {
      const enElServidor = new Set(material.sobresClaves.map((sobre) => sobre.keyId));
      await recordarCuenta(usuario, dispositivoId, [
        // Nunca se tira una clave porque el servidor no la mencione: puede ser
        // la única copia que queda.
        ...copia.sobres.filter((sobre) => !enElServidor.has(sobre.keyId)),
        ...material.sobresClaves,
        ...nuevos,
      ]);
    }
    return 'alDia';
  } catch {
    // Nunca se registra el motivo: puede llevar dentro datos de la cuenta
    // (invariante 2).
    return 'sinRespuesta';
  }
}

/** Borra las claves de memoria por inactividad, sin cerrar la sesión. */
export function bloquearSesion(): void {
  bloquearTemporalmente();
}

/**
 * Vuelve a abrir la sesión de quien **ya se ha identificado**.
 *
 * Tras un bloqueo por inactividad basta con lo que hay en el dispositivo, así
 * que funciona sin conexión. Al abrir la aplicación desde cero no hay nada que
 * reabrir y se sigue el camino del arranque.
 */
export async function reabrirSesion(
  dependencias: DependenciasAcceso,
  usuarioId: string,
): Promise<{ readonly tipo: 'reabierta' } | SiguientePaso> {
  if (await reabrir(usuarioId)) {
    return { tipo: 'reabierta' };
  }
  return reanudarSesion(dependencias, { identificado: true });
}

/**
 * Cierra la sesión sin borrar las claves de este dispositivo.
 *
 * Volver a entrar no debería obligar a escribir las 24 palabras, así que la
 * clave se queda en el almacén seguro. Lo que sí se descarta es el material
 * **en memoria**: dejarlo vivo significaría que el contenido privado sigue
 * descifrable en un dispositivo del que su dueño acaba de salir.
 *
 * Para borrar también la clave guardada está `olvidarEsteDispositivo`.
 */
/**
 * Lo que hace falta para salir del todo.
 *
 * El servicio de notificaciones llega por parámetro y no se importa: este
 * archivo es un caso de uso y no debe construir infraestructura. Que sea
 * opcional permite que quien no lo tenga a mano —una prueba, un camino de
 * arranque— siga pudiendo cerrar sesión.
 */
export interface DependenciasSalida {
  readonly notificaciones?: { olvidarTodo: () => Promise<void> };
}

/**
 * Retira los avisos programados al salir.
 *
 * No es limpieza: es privacidad. Los recordatorios hablan del contenido de
 * quien acaba de irse —«tu momento de oración» a las diez— y seguirían
 * apareciendo en la pantalla bloqueada de un teléfono en el que esa persona
 * ya no tiene sesión. Es el caso del teléfono prestado o compartido, que es
 * exactamente para el que existe cerrar sesión.
 *
 * Un fallo aquí **no impide salir**. Quedarse dentro por no haber podido
 * cancelar un recordatorio sería el peor de los dos males.
 */
async function retirarAvisos(dependencias?: DependenciasSalida): Promise<void> {
  try {
    await dependencias?.notificaciones?.olvidarTodo();
  } catch {
    // Nunca se registra el motivo: vendría del sistema de notificaciones y
    // podría llevar dentro el identificador de un aviso (invariante 2).
  }
}

export async function salir(dependencias?: DependenciasSalida): Promise<void> {
  bloquear();
  // Antes que nada que dependa de la red: es lo que impide que la cuenta se
  // vuelva a abrir sola.
  await borrarCuentaLocal();
  await retirarAvisos(dependencias);
  await cerrarSesionRemota();
}

/** Cierra sesión y borra la clave maestra de este dispositivo. */
export async function olvidarEsteDispositivo(dependencias?: DependenciasSalida): Promise<void> {
  await olvidarDispositivo();
  await borrarCuentaLocal();
  await retirarAvisos(dependencias);
  await cerrarSesionRemota();
}
