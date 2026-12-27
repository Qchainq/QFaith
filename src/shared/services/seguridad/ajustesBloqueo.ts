// Copia en el dispositivo de los ajustes de bloqueo.
//
// Los ajustes viven en el servidor, y eso no sirve para esto: al abrir la
// aplicación hay que saber si toca pedir la huella **antes** de enseñar nada,
// también sin conexión. Aquí se guarda lo último que se supo.
//
// Va en el almacén seguro y no en uno normal porque de este dato depende que
// el contenido se enseñe: quien pudiera editarlo apagaría el bloqueo.
import * as AlmacenSeguro from 'expo-secure-store';

import { segundosValidos, SEGUNDOS_POR_DEFECTO } from './bloqueoAutomatico';

const CLAVE = 'qfaith.ajustes_bloqueo';

const OPCIONES = {
  keychainAccessible: AlmacenSeguro.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
} as const;

export interface AjustesBloqueo {
  readonly pedirAlAbrir: boolean;
  readonly segundosDeEspera: number;
}

export const AJUSTES_BLOQUEO_POR_DEFECTO: AjustesBloqueo = {
  pedirAlAbrir: false,
  segundosDeEspera: SEGUNDOS_POR_DEFECTO,
};

/**
 * Lo último que se supo de los ajustes de esta cuenta.
 *
 * Ante cualquier duda —nada guardado, otra cuenta, un valor estropeado, el
 * almacén que no responde— devuelve los valores por defecto, que bloquean.
 */
export async function leerAjustesBloqueo(usuarioId: string): Promise<AjustesBloqueo> {
  try {
    const bruto = await AlmacenSeguro.getItemAsync(CLAVE, OPCIONES);
    if (bruto === null) return AJUSTES_BLOQUEO_POR_DEFECTO;

    const guardado = JSON.parse(bruto) as Record<string, unknown>;
    if (
      guardado.usuarioId !== usuarioId ||
      typeof guardado.pedirAlAbrir !== 'boolean' ||
      typeof guardado.segundosDeEspera !== 'number'
    ) {
      return AJUSTES_BLOQUEO_POR_DEFECTO;
    }
    return {
      pedirAlAbrir: guardado.pedirAlAbrir,
      segundosDeEspera: segundosValidos(guardado.segundosDeEspera),
    };
  } catch {
    return AJUSTES_BLOQUEO_POR_DEFECTO;
  }
}

export async function guardarAjustesBloqueo(
  usuarioId: string,
  ajustes: AjustesBloqueo,
): Promise<void> {
  await AlmacenSeguro.setItemAsync(
    CLAVE,
    JSON.stringify({
      usuarioId,
      pedirAlAbrir: ajustes.pedirAlAbrir,
      segundosDeEspera: ajustes.segundosDeEspera,
    }),
    OPCIONES,
  );
}
