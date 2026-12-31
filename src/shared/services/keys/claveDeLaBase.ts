// La clave con la que va cifrada entera la base de este teléfono.
//
// Hay una para todo el teléfono, como la base, y no sale de él: ni al servidor, ni a otro
// teléfono, ni en una copia de seguridad del sistema. No es de nadie en particular, así que
// cerrar la sesión o borrar una cuenta no la tocan: abre también lo de las demás.
//
// Perderla es perder lo que haya en la base y no se haya subido. Por eso, antes de usar una
// nueva, se comprueba que el almacén la devuelve.
import * as AlmacenSeguro from 'expo-secure-store';

import { ErrorApp } from '@shared/errores/erroresApp';
import { generarBytesAleatorios } from '@shared/services/crypto/aleatoriedad';
import { limpiar } from '@shared/services/crypto/codificacion';

const CLAVE_DE_LA_BASE = 'qfaith.clave_base';

/** La protección de la clave maestra: con el teléfono desbloqueado, y solo en este. */
const OPCIONES = {
  keychainAccessible: AlmacenSeguro.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
} as const;

const BYTES = 32;
const CON_SU_FORMA = /^[0-9a-f]{64}$/;

/**
 * La clave, en hexadecimal, o `null` si este teléfono no la tiene.
 *
 * Que el almacén falle **no** es «no la tiene», y por eso el error sale: tomarlo por vacío
 * haría estrenar otra encima.
 */
export async function leerClaveDeLaBase(): Promise<string | null> {
  const guardada = await AlmacenSeguro.getItemAsync(CLAVE_DE_LA_BASE, OPCIONES);
  return guardada !== null && CON_SU_FORMA.test(guardada) ? guardada : null;
}

/** Crea una y la guarda. Solo para una base que todavía no va cifrada con ninguna. */
export async function estrenarClaveDeLaBase(): Promise<string> {
  const bytes = generarBytesAleatorios(BYTES);
  const clave = [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
  limpiar(bytes);

  await AlmacenSeguro.setItemAsync(CLAVE_DE_LA_BASE, clave, OPCIONES);
  if ((await leerClaveDeLaBase()) !== clave) {
    throw new ErrorApp({
      codigo: 'ALMACEN_SEGURO_NO_DISPONIBLE',
      categoria: 'cifrado',
      claveMensaje: 'errores.cifrado.claveInvalida',
      puedeReintentarse: true,
    });
  }
  return clave;
}
