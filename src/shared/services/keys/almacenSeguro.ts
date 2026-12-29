// Acceso al almacén seguro del sistema operativo (Keychain en iOS, Keystore
// en Android). Es el único lugar donde puede reposar la clave maestra en el
// dispositivo.
//
// Nunca usar `AsyncStorage` ni almacenamiento normal para material de clave:
// no está cifrado y es legible en un dispositivo comprometido.
import * as AutenticacionLocal from 'expo-local-authentication';
import * as AlmacenSeguro from 'expo-secure-store';

import { ErrorApp } from '@shared/errores/erroresApp';

const CLAVE_MAESTRA = 'qfaith.clave_maestra';
// Junto a la clave se guarda de quién es. Un dispositivo solo aloja la clave
// de una cuenta a la vez, y sin este dato no habría forma de saber si la que
// hay dentro corresponde a quien acaba de entrar: se abriría la sesión con el
// material de la persona anterior.
const DUENIO_CLAVE = 'qfaith.duenio_clave';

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
  try {
    await AlmacenSeguro.setItemAsync(CLAVE_MAESTRA, parametros.claveMaestraBase64, OPCIONES);
    await AlmacenSeguro.setItemAsync(DUENIO_CLAVE, parametros.usuarioId, OPCIONES);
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
 * Devuelve la clave maestra **solo si es de este usuario**.
 *
 * Si el dispositivo guarda la clave de otra cuenta, devuelve null: quien
 * acaba de entrar abrirá la suya con su contraseña. Devolverla igualmente
 * cifraría su contenido con el material de otra persona, y ese contenido
 * sería ilegible en cualquier otro dispositivo.
 */
export async function leerClaveMaestra(usuarioId: string): Promise<string | null> {
  const duenio = await AlmacenSeguro.getItemAsync(DUENIO_CLAVE, OPCIONES);
  if (duenio !== usuarioId) {
    return null;
  }
  return AlmacenSeguro.getItemAsync(CLAVE_MAESTRA, OPCIONES);
}

export async function borrarClaveMaestra(): Promise<void> {
  await AlmacenSeguro.deleteItemAsync(CLAVE_MAESTRA, OPCIONES);
  await AlmacenSeguro.deleteItemAsync(DUENIO_CLAVE, OPCIONES);
}
