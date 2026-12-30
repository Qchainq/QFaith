// Casos de uso del acceso a la cuenta.
//
// La pantalla no habla con repositorios ni con servicios de infraestructura
// (invariante 10): llama aquí. Y aquí se junta lo que en QFaith son dos cosas
// separadas a propósito, aunque la persona escriba una sola contraseña:
//
//   · La **identidad**, que vive en el servidor y se abre con el secreto que
//     sale de la contraseña.
//   · Las **claves**, que viven en el dispositivo. Al servidor va una copia
//     cerrada con otra llave que también sale de la contraseña y que él no ve.
//
// Por eso la contraseña basta para abrir la cuenta en otro teléfono, y por eso
// quien la olvide y además pierda el teléfono no puede recuperar lo escrito.
//
// El orden importa. Al crear una cuenta, las claves se generan **después** de
// tener sesión: si el servidor rechaza el alta a mitad, no queda una clave
// maestra huérfana en el dispositivo apuntando a una cuenta que no existe.
import { ErrorApp, esErrorApp } from '@shared/errores/erroresApp';
import {
  borrarCuentaLocal,
  cambiarCuentaLocal,
  guardarCuentaLocal,
  leerCuentaLocal,
  type CuentaLocal,
  type SobrePorSubir,
} from '@shared/services/auth/cuentaLocal';
import { recordarEliminacion } from '@shared/services/auth/eliminacionesPedidas';
import {
  cerrarSesion as cerrarSesionRemota,
  comprobarSesion,
  confirmarAlta,
  iniciarSesion as iniciarSesionRemota,
  marcaDeLaContrasena,
  pedirOtroCodigoDeAlta,
  registrar,
  sesionActual,
  tokenAcceso,
  type AltaConfirmada,
} from '@shared/services/auth/servicioAutenticacion';
import {
  derivarDeContrasena,
  derivarParaSobre,
  mismoCorreo,
  type LlaveDeSobre,
  type LlavesDeContrasena,
} from '@shared/services/crypto/contrasena';
import type { SobreRecuperacion } from '@shared/services/crypto/tipos';
import type { Puerta } from '@shared/services/auth/puertas';
import {
  abrirConContrasena,
  bloquear,
  bloquearTemporalmente,
  cerrarConContrasena,
  compararConSobre,
  conservarClaveAnterior,
  crearClavesQueFaltan,
  desbloquear,
  incorporarSobres,
  inicializarCuenta,
  olvidarDispositivo,
  reabrir,
  type SobreClavePersistido,
} from '@shared/services/keys/servicioClaves';
import {
  descargarMaterialCuenta,
  subirSobreRecuperacion,
  subirSobresDeClave,
} from '@shared/services/supabase/repositorioClaves';
import {
  asegurarDispositivo,
  esPorEstarRetirado,
  identificadorDeInstalacion,
  olvidarIdentificador,
  type DispositivoAnunciado,
  type Plataforma,
} from '@shared/services/supabase/repositorioDispositivos';
import { dispositivoRetirado } from '@shared/services/supabase/preguntasSinSesion';
import { crearRepositorioPerfil } from '@shared/services/supabase/repositorioPerfil';
import { crearClienteRest, type ClienteRest } from '@shared/services/supabase/rest';
import { leerAjustesBloqueo } from '@shared/services/seguridad/ajustesBloqueo';
import {
  guardarContrasenaEscrita,
  olvidarContrasenaEscrita,
  sePuedePedirIdentificarse,
} from '@shared/services/keys/almacenSeguro';
import { pideIdentificarseAlAbrir } from '@shared/services/seguridad/bloqueoAutomatico';
import type { UsuarioSesion } from '@shared/state/estadoSesion';

import { enTurnoDeCuenta } from './turnoDeCuenta';
import type { Credenciales } from './validacion';

/** Qué debe hacer la interfaz a continuación. */
export type SiguientePaso =
  | {
      readonly tipo: 'listo';
      readonly usuario: UsuarioSesion;
      /** UUID del dispositivo, que la sincronización necesita para atribuir cambios. */
      readonly dispositivoId: string;
      /** Queda algo por hablar con el servidor; falta `confirmarCuenta`. */
      readonly porConfirmar?: true;
    }
  | ContrasenaAnterior
  | ElegirContrasena
  | EscribirContrasena
  | Bloqueada
  | ConfirmarCorreo
  /** Hay sesión, pero aquí no hay con qué abrir: hace falta la contraseña. */
  | {
      readonly tipo: 'volverAEntrar';
      readonly correo: string;
      /** También se entra en ella con Google o con Apple. Quizá todavía no tenga contraseña. */
      readonly porPuerta?: true;
    }
  | { readonly tipo: 'sinSesion' };

/**
 * La cuenta está creada, y falta demostrar que el correo es suyo.
 *
 * Lleva dentro las llaves ya derivadas, igual que `ContrasenaAnterior`, para no volver a
 * pedir la contraseña. Solo están en memoria: quien cierre la aplicación a medias llega otra
 * vez aquí al entrar con la contraseña que tenga el servidor, que es la del primer alta.
 */
export interface ConfirmarCorreo {
  readonly tipo: 'confirmarCorreo';
  readonly correo: string;
  /** Si se acaba de mandar uno. Al entrar con una cuenta de antes, no se manda ninguno. */
  readonly enviado: boolean;
  /** Si falla después de canjearlo, se puede repetir sin otro código. */
  readonly conCodigo: (codigo: string) => Promise<SiguientePaso>;
  readonly pedirOtro: () => Promise<void>;
  /** Para quien lo haya confirmado por su cuenta, con un enlace o en otro teléfono. */
  readonly yaConfirmado: () => Promise<SiguientePaso>;
  /** Al salir de aquí, se haya terminado o no: el código pudo dejar una sesión abierta. */
  readonly dejarlo: () => Promise<void>;
}

/** Hay cuenta, pero antes de abrir nada tiene que identificarse. */
export interface Bloqueada {
  readonly tipo: 'bloqueada';
  readonly usuario: UsuarioSesion;
  /**
   * Lo que toca después, si se estaba entrando. Se puede repetir si falla.
   *
   * Al abrir la aplicación no lo hay: basta con `reabrirSesion`.
   */
  readonly seguir?: () => Promise<SiguientePaso>;
}

/**
 * La contraseña es la buena, pero el contenido sigue cerrado con la de antes.
 *
 * Pasa al cambiarla con «Olvidé mi contraseña» desde un teléfono que no tiene la
 * clave. Lo que falta por hacer va en el propio paso porque necesita la llave
 * nueva, y esa no debe pasar por el estado de la aplicación.
 */
export interface ContrasenaAnterior {
  readonly tipo: 'contrasenaAnterior';
  readonly conAnterior: (contrasena: string) => Promise<SiguientePaso>;
  /** Deja cerrado lo que hubiera. Solo con confirmación expresa. */
  readonly empezarDeNuevo: () => Promise<SiguientePaso>;
}

/**
 * Google o Apple ya han dicho quién es, y falta con qué abrir lo escrito.
 *
 * Los dos pasos piden la contraseña, que se queda aquí dentro igual que en
 * `ContrasenaAnterior`. Si se rechaza o se corta, se puede repetir.
 */
interface FaltaLaContrasena {
  readonly puerta: Puerta;
  readonly correo: string;
  readonly conContrasena: (contrasena: string) => Promise<SiguientePaso>;
}

/** No hay nada escrito todavía: es una cuenta nueva, o un alta que se cortó. */
export interface ElegirContrasena extends FaltaLaContrasena {
  readonly tipo: 'elegirContrasena';
}

/** Lo hay, y este teléfono no tiene la clave. */
export interface EscribirContrasena extends FaltaLaContrasena {
  readonly tipo: 'escribirContrasena';
}

export interface DependenciasAcceso {
  readonly plataforma: Plataforma;
  /** Qué aparato es, para reconocerlo en la lista de dispositivos. */
  readonly modelo?: string | undefined;
  /** Inyectable para las pruebas. */
  readonly rest?: ClienteRest;
}

/** El de esta persona. Si entretanto entra otra, no manda nada en su nombre. */
export function clienteDe(dependencias: DependenciasAcceso, usuarioId: string): ClienteRest {
  return (
    dependencias.rest ?? crearClienteRest({ proveerToken: async () => tokenAcceso(usuarioId) })
  );
}

export function errorAcceso(codigo: string, claveMensaje: string): ErrorApp {
  return new ErrorApp({
    codigo,
    categoria: 'autenticacion',
    claveMensaje,
    puedeReintentarse: false,
  });
}

const esElError = (causa: unknown, codigo: string): boolean =>
  esErrorApp(causa) && causa.codigo === codigo;

/** Lo del servidor, cuando ya hay algo escrito. */
interface MaterialDeCuenta {
  readonly sobresClaves: readonly SobreClavePersistido[];
  readonly sobreRecuperacion: SobreRecuperacion;
}

/** ¿Tiene puesto el bloqueo, y el teléfono con qué identificar a alguien? */
async function hayQueIdentificarse(usuarioId: string): Promise<boolean> {
  return (
    pideIdentificarseAlAbrir(await leerAjustesBloqueo(usuarioId)) &&
    (await sePuedePedirIdentificarse())
  );
}

/**
 * Pasa por el bloqueo antes de usar la clave guardada en el teléfono, si está puesto.
 *
 * El bloqueo protege un teléfono que alguien se dejó abierto. En la misma pantalla se puede
 * cerrar la sesión, y volver a entrar sin escribir la contraseña —con el Google de ese
 * teléfono, o con un código que llega a su correo— sería saltárselo. A quien la escribe no se
 * le pide nada más: con ella lo abriría en cualquier sitio.
 *
 * `null` si no hace falta. Mientras se pregunta no se queda nada abierto, y quien llama no
 * puede haber cambiado todavía nada en el servidor.
 */
export async function porElBloqueo(
  usuario: UsuarioSesion,
  seguir: () => Promise<SiguientePaso>,
): Promise<Bloqueada | null> {
  if (!(await hayQueIdentificarse(usuario.id))) return null;
  bloquear();
  return { tipo: 'bloqueada', usuario, seguir: () => enTurnoDeCuenta(seguir) };
}

/**
 * Apunta que la contraseña de la cuenta se ha escrito aquí, y qué sobre abre.
 *
 * Es lo que permite entrar otro día con Google o con Apple sin escribirla. **Solo cuando el
 * servidor la ha comprobado y tiene el sobre cerrado con ella**: si faltara una de las dos,
 * ese día se entraría sin que nadie terminara de arreglarlo.
 */
export async function apuntarQueSeEscribio(
  usuarioId: string,
  { nonceBase64: sobre }: SobreRecuperacion,
  laQueSeHaPuesto?: string,
): Promise<void> {
  try {
    const marca = laQueSeHaPuesto ?? (await marcaDeLaContrasena());
    await guardarContrasenaEscrita(usuarioId, { marca, sobre });
  } catch {
    // No impide entrar. La próxima vez se pedirá.
    await olvidarContrasenaEscrita(usuarioId).catch(() => undefined);
  }
}

const NADA_POR_HACER = { sobrePorSubir: null, correoPorCambiar: null } as const;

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
  porHacer: Pick<CuentaLocal, 'sobrePorSubir' | 'correoPorCambiar'> = NADA_POR_HACER,
): Promise<void> {
  await guardarCuentaLocal({ usuario, dispositivoId, sobres, ...porHacer }).catch(() => undefined);
}

/**
 * Dice al servidor que este dispositivo está aquí, con esta sesión.
 *
 * Eso último importa: es la sesión que se cierra si alguien lo retira, así que
 * hay que decirlo cada vez que se estrena una.
 */
export async function anunciarDispositivo(
  dependencias: DependenciasAcceso,
  usuarioId: string,
): Promise<DispositivoAnunciado> {
  return asegurarDispositivo({
    rest: clienteDe(dependencias, usuarioId),
    usuarioId,
    identificadorPublico: await identificadorDeInstalacion(),
    plataforma: dependencias.plataforma,
    ...(dependencias.modelo === undefined ? {} : { nombre: dependencias.modelo }),
  });
}

/**
 * Da de alta el dispositivo de quien acaba de entrar con su contraseña.
 *
 * Si se le había retirado el acceso, es que su dueño lo ha recuperado: vuelve
 * como un dispositivo nuevo.
 */
async function registrarDispositivo(
  dependencias: DependenciasAcceso,
  usuarioId: string,
): Promise<string> {
  const conocido = await anunciarDispositivo(dependencias, usuarioId);
  if (!conocido.retirado) return conocido.id;
  await olvidarIdentificador();
  return (await anunciarDispositivo(dependencias, usuarioId)).id;
}

/**
 * Crea una cuenta nueva.
 *
 * Si el proyecto exige confirmar el correo, no hay sesión y no se puede
 * continuar: sin token no se pueden subir los sobres. Las claves se estrenan
 * cuando lo confirme.
 *
 * Si ese correo ya tenía cuenta el servidor contesta lo mismo y no manda nada, para no decir
 * a cualquiera quién la tiene. Por eso aquí tampoco se distingue.
 */
export async function crearCuenta(
  dependencias: DependenciasAcceso,
  { correo, contrasena }: Credenciales,
): Promise<SiguientePaso> {
  const llaves = await derivarDeContrasena({ correo, contrasena });
  const alta = await registrar({ correo, secreto: llaves.secretoDeAcceso });
  if (!alta.conSesion) {
    return faltaConfirmar(dependencias, correo, llaves, { enviado: true });
  }
  return estrenarCuenta(dependencias, alta.usuario, llaves.llaveDeSobre, { sustituye: false });
}

function faltaConfirmar(
  dependencias: DependenciasAcceso,
  correo: string,
  llaves: LlavesDeContrasena,
  { enviado }: Pick<ConfirmarCorreo, 'enviado'>,
): ConfirmarCorreo {
  // El código solo se puede canjear una vez. Si después falla algo —sin red, por ejemplo—, el
  // segundo intento sigue desde ahí: primero la contraseña y luego entrar. Entrar sin haberla
  // puesto dejaría valiendo la del primer alta, que pudo ser de otra persona.
  let sinContrasena: AltaConfirmada | null = null;
  let confirmado = false;
  let dejado = false;

  const cerrar = async (): Promise<void> => {
    const abierta = sinContrasena;
    sinContrasena = null;
    await abierta?.cerrar();
  };

  /**
   * `siNoEsta`: lo que se dice si el correo está sin confirmar **o la contraseña no es la
   * suya**. Es lo mismo a propósito: distinguirlos diría si ese correo ya tenía cuenta.
   */
  const entrar = async (siNoEsta: ErrorApp): Promise<SiguientePaso> => {
    const paso = await entrarConLlaves(dependencias, correo, llaves).catch((causa: unknown) => {
      throw esElError(causa, 'CREDENCIALES_INVALIDAS') ? siNoEsta : causa;
    });
    // Ya está en la pantalla que lo pide. Volver a ella sin decir nada parecería que el
    // botón no hace nada.
    if (paso.tipo === 'confirmarCorreo') throw siNoEsta;
    return paso;
  };

  const seguir = async (): Promise<SiguientePaso> => {
    if (sinContrasena !== null) {
      try {
        await sinContrasena.ponerContrasena(llaves.secretoDeAcceso);
      } catch (causa) {
        // Ya no hay nadie que vaya a repetirlo.
        if (dejado) await cerrar();
        throw causa;
      }
      sinContrasena = null;
      confirmado = true;
    }
    return entrar(errorAcceso('TODAVIA_NO_SE_ENTRA', 'autenticacion.confirmarCorreo.todaviaNo'));
  };

  return {
    tipo: 'confirmarCorreo',
    correo,
    enviado,

    async conCodigo(codigo) {
      if (sinContrasena === null && !confirmado) {
        try {
          sinContrasena = await confirmarAlta({ correo, codigo });
        } catch (causa) {
          if (!esErrorApp(causa) || causa.codigo !== 'CODIGO_NO_VALIDO') throw causa;
          // Un código gastado se rechaza igual que uno malo. Si el intento de antes llegó y lo
          // que se perdió fue la respuesta, ya se puede entrar.
          return entrar(causa);
        }
      }
      return seguir();
    },

    async pedirOtro() {
      // A un correo confirmado el servidor no le manda nada, y contesta igual.
      if (sinContrasena !== null || confirmado) {
        throw errorAcceso('CORREO_YA_CONFIRMADO', 'autenticacion.confirmarCorreo.yaEsta');
      }
      await pedirOtroCodigoDeAlta(correo);
    },

    yaConfirmado: seguir,

    async dejarlo() {
      dejado = true;
      await cerrar();
    },
  };
}

/**
 * Da a una cuenta sus primeras claves.
 *
 * Normalmente al crearla, pero no siempre: quien tiene que confirmar el correo
 * no puede hasta que vuelve, y un alta puede cortarse a medias.
 *
 * **El sobre de recuperación va el último**, y nadie entra hasta que está. Con
 * ese orden, un corte en cualquier punto deja una cuenta que se vuelve a
 * estrenar sin que se pierda nada.
 */
export async function estrenarCuenta(
  dependencias: DependenciasAcceso,
  usuario: UsuarioSesion,
  llave: LlaveDeSobre,
  { sustituye }: { readonly sustituye: boolean },
): Promise<SiguientePaso> {
  const rest = clienteDe(dependencias, usuario.id);
  const dispositivoId = await registrarDispositivo(dependencias, usuario.id);
  const { sobresClaves, sobreRecuperacion } = await inicializarCuenta({
    usuarioId: usuario.id,
    llave,
  });

  try {
    await subirSobresDeClave({ rest, usuarioId: usuario.id, sobresClaves });
    await subirSobreRecuperacion({ rest, usuarioId: usuario.id, sobreRecuperacion, sustituye });
  } catch (causa) {
    if (!(await llego(rest, sobreRecuperacion))) {
      // Sin material en el servidor, la cuenta no se podría abrir en otro
      // dispositivo. Es mejor deshacer las claves locales y que el usuario lo
      // intente otra vez que dejarle una cuenta a medias sin saberlo.
      await olvidarDispositivo(usuario.id);
      throw causa;
    }
  }

  await recordarCuenta(usuario, dispositivoId, sobresClaves);
  await apuntarQueSeEscribio(usuario.id, sobreRecuperacion);
  return { tipo: 'listo', usuario, dispositivoId };
}

/**
 * ¿Está este sobre en el servidor, aunque subirlo diera error?
 *
 * Pasa cuando la petición llega y lo que se pierde es la respuesta. Olvidar las
 * claves entonces dejaría la cuenta cerrada con unas que ya no tiene nadie.
 */
async function llego(rest: ClienteRest, sobre: SobreRecuperacion): Promise<boolean> {
  try {
    const { sobreRecuperacion } = await descargarMaterialCuenta({ rest });
    return sobreRecuperacion?.envoltorioBase64 === sobre.envoltorioBase64;
  } catch {
    return false;
  }
}

/** Entra con una cuenta existente, en este teléfono o en uno nuevo. */
export async function entrarConCuenta(
  dependencias: DependenciasAcceso,
  { correo, contrasena }: Credenciales,
): Promise<SiguientePaso> {
  return entrarConLlaves(
    dependencias,
    correo,
    await derivarDeContrasena({ correo, contrasena }),
    contrasena,
  );
}

/**
 * Lo mismo con la contraseña ya derivada, que cuesta segundos.
 *
 * `contrasena` es para cuando se entra con la de siempre y lo que cambió fue el
 * correo. Sin ella se preguntaría por «la anterior», que es la misma.
 *
 * Con el correo sin confirmar no se entra, pero la contraseña es la buena: el servidor la
 * comprueba antes de decirlo. Lo que toca es el código, y no un error sin salida.
 */
export async function entrarConLlaves(
  dependencias: DependenciasAcceso,
  correo: string,
  llaves: LlavesDeContrasena,
  contrasena?: string,
): Promise<SiguientePaso> {
  const { secretoDeAcceso, llaveDeSobre } = llaves;
  const sesion = await iniciarSesionRemota({ correo, secreto: secretoDeAcceso }).catch(
    (causa: unknown) => {
      if (esElError(causa, 'CORREO_SIN_CONFIRMAR')) return null;
      throw causa;
    },
  );
  if (sesion === null) return faltaConfirmar(dependencias, correo, llaves, { enviado: false });
  const { usuario } = sesion;
  const abierta = await abrirConLlave(dependencias, usuario, llaveDeSobre);
  if (abierta !== null) return abierta;

  /** Abre con la contraseña que cerró el sobre, y lo vuelve a cerrar con la de ahora. */
  const abrirConLaDelSobre = async (
    escrita: string,
    vale: (sobre: SobreRecuperacion) => boolean = () => true,
  ): Promise<SiguientePaso | null> => {
    const { sobresClaves, sobreRecuperacion } = await descargarMaterialCuenta({
      rest: clienteDe(dependencias, usuario.id),
    });
    if (sobreRecuperacion === null || !vale(sobreRecuperacion)) return null;
    const llave = await derivarParaSobre({ sobre: sobreRecuperacion, contrasena: escrita });
    return (await abrirConContrasena({
      usuarioId: usuario.id,
      llave,
      sobreRecuperacion,
      sobresClaves,
    }))
      ? // La ha abierto lo que ha escrito, y no la clave que hubiera aquí.
        abrirConLlave(dependencias, usuario, llaveDeSobre, { identificado: true })
      : null;
  };

  if (contrasena !== undefined) {
    const conElCorreoDeAntes = await abrirConLaDelSobre(
      contrasena,
      (sobre) => !mismoCorreo(llaveDeSobre, sobre),
    );
    if (conElCorreoDeAntes !== null) return conElCorreoDeAntes;
  }

  // Entre que se pregunta y se contesta pueden pasar minutos, y lo que se
  // recomienda ahí es entrar desde el otro teléfono. Por eso las dos salidas
  // miran antes si ya se abre con la contraseña nueva: empezar de nuevo sin
  // mirarlo pisaría justo lo que la persona acaba de arreglar.
  return {
    tipo: 'contrasenaAnterior',

    async conAnterior(anterior) {
      const paso = await abrirConLlave(dependencias, usuario, llaveDeSobre);
      if (paso !== null) return paso;

      const conLaNueva = await abrirConLaDelSobre(anterior);
      if (conLaNueva === null) {
        throw errorAcceso('CONTRASENA_ANTERIOR_NO_ABRE', 'errores.cuenta.contrasenaAnteriorNoAbre');
      }
      return conLaNueva;
    },

    empezarDeNuevo: async () =>
      (await abrirConLlave(dependencias, usuario, llaveDeSobre)) ??
      estrenarCuenta(dependencias, usuario, llaveDeSobre, { sustituye: true }),
  };
}

/**
 * Abre el contenido de quien ya ha entrado, o `null` si esta contraseña no lo
 * abre.
 *
 * Si el teléfono tiene la clave, se usa la suya y se aprovecha para dejar bien
 * el servidor: es el único momento en que están a la vez la clave y la
 * contraseña.
 */
async function abrirConLlave(
  dependencias: DependenciasAcceso,
  usuario: UsuarioSesion,
  llave: LlaveDeSobre,
  opciones: ComoSeAbre = {},
): Promise<SiguientePaso | null> {
  const { sobresClaves, sobreRecuperacion } = await descargarMaterialCuenta({
    rest: clienteDe(dependencias, usuario.id),
  });
  return sobreRecuperacion === null
    ? estrenarCuenta(dependencias, usuario, llave, { sustituye: false })
    : abrirLoDescargado(
        dependencias,
        usuario,
        llave,
        { sobresClaves, sobreRecuperacion },
        opciones,
      );
}

export interface ComoSeAbre {
  /** Ya ha pasado por el bloqueo, o ha escrito lo que abre esto. */
  readonly identificado?: boolean;
  /** El servidor no la ha comprobado: solo se sabe que abre el sobre. */
  readonly sinComprobar?: boolean;
}

/**
 * Lo mismo, cuando ya se sabe qué hay en el servidor.
 *
 * **La contraseña tiene que estar comprobada**, por el servidor o porque abre este mismo
 * sobre. Si la clave está en el teléfono y el sobre no se abre con ella, se da por hecho que
 * se acaba de cambiar y se vuelve a cerrar con la nueva.
 *
 * En ese caso la que abre es la clave del teléfono y no la contraseña, así que antes se pasa
 * por el bloqueo (ver `porElBloqueo`). Volver a cerrar el sobre primero sería peor que
 * no pedirlo: bastaría para abrirlo todo desde otro teléfono.
 */
export async function abrirLoDescargado(
  dependencias: DependenciasAcceso,
  usuario: UsuarioSesion,
  llave: LlaveDeSobre,
  { sobresClaves, sobreRecuperacion }: MaterialDeCuenta,
  { identificado = false, sinComprobar = false }: ComoSeAbre = {},
): Promise<SiguientePaso | null> {
  const rest = clienteDe(dependencias, usuario.id);
  const usuarioId = usuario.id;
  let sobres = sobresClaves;
  let sobrePorSubir: SobrePorSubir | null = null;
  /** El que hay en el servidor, si se abre con esta contraseña. */
  let enSuSitio: SobreRecuperacion | null = sobreRecuperacion;

  if (!(await desbloquear(usuarioId, sobres))) {
    if (
      !(await abrirConContrasena({ usuarioId, llave, sobreRecuperacion, sobresClaves: sobres }))
    ) {
      return null;
    }
  } else {
    const comoEsta = compararConSobre(llave, sobreRecuperacion);
    if (comoEsta !== 'estaClave' && !identificado) {
      const antes = await porElBloqueo(usuario, () =>
        seguirIdentificado(dependencias, usuario, llave, sinComprobar),
      );
      if (antes !== null) return antes;
    }
    switch (comoEsta) {
      case 'estaClave':
        break;
      case 'cerradoConOtra': {
        // Se acaba de cambiar la contraseña. Hasta que el servidor tenga el
        // sobre cerrado con la nueva, un teléfono nuevo pediría la de antes. Si
        // no se puede subir ahora se guarda aquí y lo sube `confirmarCuenta`:
        // más tarde ya no habrá contraseña con la que volver a hacerlo.
        const nuevo = cerrarConContrasena(llave);
        try {
          await subirSobreRecuperacion({
            rest,
            usuarioId,
            sobreRecuperacion: nuevo,
            sustituye: true,
          });
          enSuSitio = nuevo;
        } catch {
          enSuSitio = null;
          sobrePorSubir = {
            ...nuevo,
            enLugarDe: sobreRecuperacion.envoltorioBase64,
            siSeCambio: false,
          };
        }
        break;
      }
      case 'otraClave': {
        // Alguien empezó de nuevo en otro teléfono, y este todavía tiene la
        // clave de lo de antes. Primero se pone a salvo; si falla, no se entra
        // y se vuelve a intentar.
        const anterior = conservarClaveAnterior({ llave, sobreRecuperacion });
        await subirSobresDeClave({ rest, usuarioId, sobresClaves: [anterior] });
        sobres = [...sobres, anterior];
        await abrirConContrasena({ usuarioId, llave, sobreRecuperacion, sobresClaves: sobres });
      }
    }
  }

  const paso = await terminarDeEntrar(dependencias, usuario, sobres, sobrePorSubir);
  // Si ha quedado algo por subir lo apunta `confirmarCuenta`, cuando lo suba.
  if (enSuSitio !== null && !sinComprobar) await apuntarQueSeEscribio(usuarioId, enSuSitio);
  return paso;
}

/** Vuelve a mirar qué hay en el servidor: han podido pasar minutos. */
async function seguirIdentificado(
  dependencias: DependenciasAcceso,
  usuario: UsuarioSesion,
  llave: LlaveDeSobre,
  sinComprobar: boolean,
): Promise<SiguientePaso> {
  const paso = await abrirConLlave(dependencias, usuario, llave, {
    identificado: true,
    sinComprobar,
  });
  if (paso !== null) return paso;
  // La clave ya no está en el teléfono.
  throw errorAcceso('SIN_CLAVE', 'errores.autenticacion');
}

/** Lo que falta con las claves ya abiertas, se hayan abierto como se hayan abierto. */
export async function terminarDeEntrar(
  dependencias: DependenciasAcceso,
  usuario: UsuarioSesion,
  sobres: readonly SobreClavePersistido[],
  sobrePorSubir: SobrePorSubir | null = null,
): Promise<SiguientePaso> {
  const nuevos = await completarDominios(clienteDe(dependencias, usuario.id), usuario.id);
  const dispositivoId = await registrarDispositivo(dependencias, usuario.id);
  if (sobrePorSubir === null) {
    await recordarCuenta(usuario, dispositivoId, [...sobres, ...nuevos]);
    return { tipo: 'listo', usuario, dispositivoId };
  }
  // Aquí sí importa que se guarde: es la única copia de ese sobre.
  await guardarCuentaLocal({
    usuario,
    dispositivoId,
    sobres: [...sobres, ...nuevos],
    ...NADA_POR_HACER,
    sobrePorSubir,
  });
  return { tipo: 'listo', usuario, dispositivoId, porConfirmar: true };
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
 * ya en pantalla, a `confirmarCuenta`.
 *
 * Si aquí no hay con qué abrir —se perdió la clave, o la última vez no se llegó
 * a entrar del todo— se pide la contraseña, aunque haya sesión. Es la única que
 * puede traer la clave, y entrar sin ella se saltaría lo que `abrirConLlave`
 * tiene que dejar bien en el servidor.
 *
 * Con el bloqueo puesto se detiene **antes de abrir las claves**: pedir la
 * huella con el contenido ya descifrado sería solo una cortina. Quien ya se ha
 * identificado vuelve a llamar con `identificado`.
 */
export async function reanudarSesion({
  identificado = false,
}: { readonly identificado?: boolean } = {}): Promise<SiguientePaso> {
  const local = await leerCuentaLocal();
  if (local !== null) {
    const { usuario, dispositivoId, sobres } = local;
    if (!identificado && (await hayQueIdentificarse(usuario.id))) {
      return { tipo: 'bloqueada', usuario };
    }
    if (await desbloquear(usuario.id, sobres)) {
      return { tipo: 'listo', usuario, dispositivoId, porConfirmar: true };
    }
  }

  const usuario = await sesionActual();
  if (usuario === null) return { tipo: 'sinSesion' };
  const { correo, porPuerta } = usuario;
  return { tipo: 'volverAEntrar', correo, ...(porPuerta === true ? { porPuerta } : {}) };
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

/** ¿Es de la contraseña que hay ahora, o de una que no llegó a cambiarse? */
async function vale({ siSeCambio, nonceBase64 }: SobrePorSubir): Promise<boolean> {
  return !siSeCambio || (await marcaDeLaContrasena()) === nonceBase64;
}

export type ResultadoDeConfirmar = 'alDia' | 'sinRespuesta' | 'cerrada' | 'retirada';

/**
 * Comprueba con el servidor una cuenta que se abrió sin preguntarle.
 *
 * Va por detrás, con el contenido ya en pantalla. Devuelve `cerrada` solo si
 * el servidor **dice** que la sesión no vale, y quien llama tiene que echar a
 * quien esté dentro. No tener red, o que algo falle a medias, no es motivo para
 * echar a nadie; quien llama lo reintenta.
 *
 * `retirada` es que alguien le quitó el acceso a este teléfono desde otro, que es
 * lo que se hace cuando se pierde. Además de salir hay que borrar la clave.
 */
export function confirmarCuenta(
  dependencias: DependenciasAcceso,
  usuario: UsuarioSesion,
): Promise<ResultadoDeConfirmar> {
  return enTurnoDeCuenta(() => confirmar(dependencias, usuario));
}

async function confirmar(
  dependencias: DependenciasAcceso,
  usuario: UsuarioSesion,
): Promise<ResultadoDeConfirmar> {
  try {
    const sesion = await comprobarSesion();
    if (sesion.tipo === 'sinRespuesta') return 'sinRespuesta';
    if (sesion.tipo === 'cerrada') return (await meRetiraron(usuario.id)) ? 'retirada' : 'cerrada';
    if (sesion.usuario.id !== usuario.id) return 'cerrada';

    const rest = clienteDe(dependencias, usuario.id);
    const material = await descargarMaterialCuenta({ rest });
    const local = await leerCuentaLocal();
    const pendiente = local?.usuario.id === usuario.id ? local.sobrePorSubir : null;
    if (pendiente !== null && (await vale(pendiente))) {
      const enElServidor = material.sobreRecuperacion?.envoltorioBase64;
      if (enElServidor === pendiente.enLugarDe) {
        const { enLugarDe: _, siSeCambio: __, ...sobreRecuperacion } = pendiente;
        await subirSobreRecuperacion({
          rest,
          usuarioId: usuario.id,
          sobreRecuperacion,
          sustituye: true,
        });
      } else if (enElServidor !== pendiente.envoltorioBase64) {
        // Mientras no se podía subir, alguien empezó de nuevo desde otro
        // teléfono. Pisarlo cerraría lo que ya tenga escrito, y para juntar las
        // dos claves hace falta la contraseña: que vuelva a entrar.
        return 'cerrada';
      }
      await apuntarQueSeEscribio(usuario.id, pendiente);
    }
    incorporarSobres(material.sobresClaves);
    const nuevos = await completarDominios(rest, usuario.id);

    // Volver a darlo de alta es idempotente y además refresca `last_seen_at`,
    // que es lo que permite al usuario reconocer sus dispositivos activos.
    const { id: dispositivoId, retirado } = await anunciarDispositivo(dependencias, usuario.id);
    if (retirado) return 'retirada';
    await anotarEliminacion(rest, usuario.id);

    // Si mientras tanto cerró sesión, la copia ya no está, y volver a
    // escribirla le dejaría la cuenta abierta en el próximo arranque.
    const enElServidor = new Set(material.sobresClaves.map((sobre) => sobre.keyId));
    await cambiarCuentaLocal(usuario.id, (copia) => ({
      // Lo demás es lo de la copia, y no aquello con lo que se empezó: puede haber
      // cambiado de correo.
      ...copia,
      dispositivoId,
      sobres: [
        // Nunca se tira una clave porque el servidor no la mencione: puede ser
        // la única copia que queda.
        ...copia.sobres.filter((sobre) => !enElServidor.has(sobre.keyId)),
        ...material.sobresClaves,
        ...nuevos,
      ],
      // Solo se da por resuelto lo que se ha mirado aquí.
      sobrePorSubir:
        copia.sobrePorSubir?.envoltorioBase64 === pendiente?.envoltorioBase64
          ? null
          : copia.sobrePorSubir,
      // Si no se puede guardar, el siguiente arranque volverá a necesitar la red.
    })).catch(() => undefined);
    return 'alDia';
  } catch (causa) {
    // Nunca se registra el motivo: puede llevar dentro datos de la cuenta
    // (invariante 2).
    return esPorEstarRetirado(causa) ? 'retirada' : 'sinRespuesta';
  }
}

/**
 * ¿La sesión se cerró porque retiraron este teléfono?
 *
 * Si no se puede averiguar se sale igual, sin borrar la clave: quien solo cambió
 * la contraseña desde otro sitio puede necesitarla.
 */
async function meRetiraron(usuarioId: string): Promise<boolean> {
  const local = await leerCuentaLocal();
  if (local?.usuario.id !== usuarioId) return false;
  return dispositivoRetirado(local.dispositivoId).catch(() => false);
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
  usuarioId: string,
): Promise<{ readonly tipo: 'reabierta' } | SiguientePaso> {
  if (await reabrir(usuarioId)) {
    return { tipo: 'reabierta' };
  }
  return reanudarSesion({ identificado: true });
}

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
  /**
   * Lo que se está intentando subir antes de irse. Ya en marcha, con su propio límite de
   * tiempo, y sin que pueda fallar.
   */
  readonly ultimaRonda?: Promise<void>;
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

/**
 * Cierra la sesión sin borrar las claves de este dispositivo.
 *
 * La clave se queda en el almacén seguro: es lo que permite que quien olvide la
 * contraseña la cambie desde este teléfono sin perder nada. Lo que sí se
 * descarta es el material **en memoria**: dejarlo vivo significaría que el
 * contenido privado sigue descifrable en un dispositivo del que su dueño acaba
 * de salir.
 *
 * Para borrar también la clave guardada está `olvidarEsteDispositivo`.
 */
export async function salir(dependencias?: DependenciasSalida): Promise<void> {
  bloquear();
  // Antes que nada que dependa de la red: es lo que impide que la cuenta se
  // vuelva a abrir sola.
  await borrarCuentaLocal();
  await retirarAvisos(dependencias);
  // Con la sesión cerrada en el servidor ya no subiría nada. Para eso no hacen falta las
  // claves, que lo que sube va cifrado: aquí ya no se puede abrir nada.
  await dependencias?.ultimaRonda;
  await cerrarSesionRemota();
}

/**
 * Lo dice si quitar la clave de este teléfono podría dejar algo sin abrir.
 *
 * Mientras no sube el sobre cerrado con la contraseña nueva, el del servidor se abre con la
 * de antes; y si se cambió porque nadie la recordaba, la única que abre lo escrito es la que
 * hay aquí.
 */
export async function comprobarQueNoHaceFaltaLaClave(usuarioId: string): Promise<void> {
  const local = await leerCuentaLocal();
  if (local?.usuario.id !== usuarioId) return;
  if (local.sobrePorSubir === null && local.correoPorCambiar === null) return;
  throw errorAcceso('CLAVE_NECESARIA', 'errores.cuenta.claveNecesaria');
}

/** Cierra sesión y borra de este dispositivo la clave maestra de quien estaba. */
export async function olvidarEsteDispositivo(
  usuarioId: string,
  dependencias?: DependenciasSalida,
): Promise<void> {
  await olvidarDispositivo(usuarioId);
  await borrarCuentaLocal();
  await retirarAvisos(dependencias);
  await dependencias?.ultimaRonda;
  await cerrarSesionRemota();
}
