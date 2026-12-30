// Acceso al almacén seguro del sistema operativo (Keychain en iOS, Keystore
// en Android). Es el único lugar donde puede reposar la clave maestra en el
// dispositivo.
//
// Nunca usar `AsyncStorage` ni almacenamiento normal para material de clave:
// no está cifrado y es legible en un dispositivo comprometido.
import * as AutenticacionLocal from 'expo-local-authentication';
import * as AlmacenSeguro from 'expo-secure-store';
import { z } from 'zod';

import { ErrorApp } from '@shared/errores/erroresApp';

/**
 * Una entrada por persona: en una tableta de casa entran varias.
 *
 * Antes había una sola para todo el teléfono, y al entrar la segunda desaparecía la clave de
 * la primera. Quien contaba con «Olvidé mi contraseña» en ese teléfono lo perdía todo sin que
 * nadie se lo dijera.
 */
const claveDe = (usuarioId: string): string => `qfaith.clave_maestra.${usuarioId}`;
const escritaDe = (usuarioId: string): string => `qfaith.contrasena_escrita.${usuarioId}`;

// La de antes, con de quién es al lado. Se sigue leyendo: en los teléfonos que ya usaban la
// aplicación, la clave está ahí.
const UNA_PARA_TODOS = 'qfaith.clave_maestra';
const DE_QUIEN_ES = 'qfaith.duenio_clave';

/**
 * Opciones de almacenamiento.
 *
 * `WHEN_UNLOCKED_THIS_DEVICE_ONLY` impide que el valor viaje en una copia de
 * seguridad del sistema a otro dispositivo: la clave maestra solo puede
 * llegar a un dispositivo nuevo por el camino que hemos diseñado, que es la
 * contraseña.
 */
const OPCIONES = {
  keychainAccessible: AlmacenSeguro.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
} as const;

export interface EstadoBiometria {
  readonly disponible: boolean;
  readonly configurada: boolean;
}

export async function consultarBiometria(): Promise<EstadoBiometria> {
  const [disponible, configurada] = await Promise.all([
    AutenticacionLocal.hasHardwareAsync(),
    AutenticacionLocal.isEnrolledAsync(),
  ]);
  return { disponible, configurada };
}

/** Qué ha puesto en el teléfono para identificarse. Las dos falsas: un PIN, o nada. */
export async function conQueSeIdentifica(): Promise<{
  readonly rostro: boolean;
  readonly huella: boolean;
}> {
  // El teléfono dice lo que sabe hacer aunque no se use: sin nada dado de alta, no hay.
  if (!(await AutenticacionLocal.isEnrolledAsync())) return { rostro: false, huella: false };
  const tipos = await AutenticacionLocal.supportedAuthenticationTypesAsync();
  const { FACIAL_RECOGNITION, FINGERPRINT } = AutenticacionLocal.AuthenticationType;
  return { rostro: tipos.includes(FACIAL_RECOGNITION), huella: tipos.includes(FINGERPRINT) };
}

const tieneBloqueo = async (): Promise<boolean> =>
  (await AutenticacionLocal.getEnrolledLevelAsync()) !== AutenticacionLocal.SecurityLevel.NONE;

/**
 * Si este teléfono tiene algo con lo que identificarse: rostro, huella, PIN o patrón.
 *
 * Bloquear sin nada de eso no protege: la aplicación se cerraría y se volvería a abrir sola,
 * en mitad de lo que se estuviera leyendo. Ante la duda se responde que sí, y se pide.
 */
export async function sePuedePedirIdentificarse(): Promise<boolean> {
  try {
    return await tieneBloqueo();
  } catch {
    return true;
  }
}

/**
 * Pide confirmar quién está delante: huella, rostro o, si no hay, el PIN.
 *
 * Solo desbloquea la clave que ya está en el dispositivo: no autentica
 * contra el servidor ni sustituye al cifrado.
 *
 * Se pregunta por el **nivel de seguridad del teléfono** y no por la
 * biometría. Un teléfono que solo tiene PIN figura «sin biometría», y uno al
 * que se le quita a QFaith el permiso de Face ID, también: preguntando por
 * ella, los dos se abrían sin pedir nada.
 */
export async function pedirDesbloqueoBiometrico(motivo: string): Promise<boolean> {
  if (!(await tieneBloqueo())) {
    // El teléfono no tiene ningún bloqueo, ni siquiera PIN: no hay nada que
    // pedir, y negar el paso dejaría a la persona fuera de lo suyo para
    // siempre. La pantalla de ajustes avisa de este caso.
    return true;
  }
  const resultado = await AutenticacionLocal.authenticateAsync({
    promptMessage: motivo,
    disableDeviceFallback: false,
  });
  return resultado.success;
}

export async function guardarClaveMaestra(parametros: {
  readonly usuarioId: string;
  readonly claveMaestraBase64: string;
}): Promise<void> {
  const { usuarioId, claveMaestraBase64 } = parametros;
  try {
    await AlmacenSeguro.setItemAsync(claveDe(usuarioId), claveMaestraBase64, OPCIONES);
    // Después, y no antes: si se corta aquí hay dos copias, y nunca ninguna.
    await borrarLaDeAntes(usuarioId);
  } catch (causa) {
    throw new ErrorApp(
      {
        codigo: 'ALMACEN_SEGURO_NO_DISPONIBLE',
        categoria: 'cifrado',
        claveMensaje: 'errores.cifrado.claveInvalida',
        puedeReintentarse: true,
      },
      causa,
    );
  }
}

/**
 * Devuelve la clave maestra **de este usuario**, o null.
 *
 * Con la de otra cuenta en el teléfono es como si no hubiera ninguna: quien acaba de entrar
 * abrirá la suya con su contraseña. Devolverla igualmente cifraría su contenido con el
 * material de otra persona, y sería ilegible en cualquier otro dispositivo.
 */
export async function leerClaveMaestra(usuarioId: string): Promise<string | null> {
  const suya = await AlmacenSeguro.getItemAsync(claveDe(usuarioId), OPCIONES);
  if (suya !== null) return suya;
  return (await laDeAntesEsDe(usuarioId))
    ? AlmacenSeguro.getItemAsync(UNA_PARA_TODOS, OPCIONES)
    : null;
}

const laDeAntesEsDe = async (usuarioId: string): Promise<boolean> =>
  (await AlmacenSeguro.getItemAsync(DE_QUIEN_ES, OPCIONES)) === usuarioId;

async function borrarLaDeAntes(usuarioId: string): Promise<void> {
  if (!(await laDeAntesEsDe(usuarioId))) return;
  await AlmacenSeguro.deleteItemAsync(UNA_PARA_TODOS, OPCIONES);
  await AlmacenSeguro.deleteItemAsync(DE_QUIEN_ES, OPCIONES);
}

/** Borra la de esta persona. La de las demás no se toca. */
export async function borrarClaveMaestra(usuarioId: string): Promise<void> {
  await AlmacenSeguro.deleteItemAsync(claveDe(usuarioId), OPCIONES);
  await borrarLaDeAntes(usuarioId);
  await olvidarContrasenaEscrita(usuarioId);
}

/**
 * Cómo estaba la cuenta la última vez que su contraseña se escribió en este teléfono.
 *
 * No es la contraseña ni nada que salga de ella: son dos señas que ya tiene el servidor. Si
 * alguna es otra, la contraseña se ha cambiado desde entonces, y tener la clave no basta para
 * entrar sin escribirla (ver `entrarPorPuerta.ts`).
 *
 * Va con la clave y no con la cuenta porque tiene que sobrevivir a cerrar la sesión.
 */
export interface ContrasenaEscrita {
  /** La que Supabase guarda junto a la contraseña. `null` si nunca se ha cambiado. */
  readonly marca: string | null;
  /** El nonce del sobre que esa contraseña abre. */
  readonly sobre: string;
}

const esquemaEscrita = z.object({ marca: z.string().nullable(), sobre: z.string() });

export async function guardarContrasenaEscrita(
  usuarioId: string,
  { marca, sobre }: ContrasenaEscrita,
): Promise<void> {
  await AlmacenSeguro.setItemAsync(
    escritaDe(usuarioId),
    JSON.stringify({ marca, sobre }),
    OPCIONES,
  );
}

/** `null` si no consta. Ante la duda también: entonces se pide la contraseña. */
export async function leerContrasenaEscrita(usuarioId: string): Promise<ContrasenaEscrita | null> {
  try {
    const guardada = await AlmacenSeguro.getItemAsync(escritaDe(usuarioId), OPCIONES);
    return guardada === null ? null : esquemaEscrita.parse(JSON.parse(guardada));
  } catch {
    return null;
  }
}

export async function olvidarContrasenaEscrita(usuarioId: string): Promise<void> {
  await AlmacenSeguro.deleteItemAsync(escritaDe(usuarioId), OPCIONES);
}
