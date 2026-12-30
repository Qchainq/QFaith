// Lo que queda en el teléfono cuando una cuenta deja de existir.
//
// El servidor borra lo suyo el día que toca. Aquí siguen la base local, los
// archivos y las claves, y prometimos borrarlo todo (Documento 5).
//
// **Solo se borra con la confirmación del servidor.** Que la sesión no valga
// no basta: también pasa al cerrarla desde otro dispositivo, y quizá allí se
// canceló la eliminación. Sin red no se borra nada; se vuelve a preguntar la
// próxima vez.
import { borrarCuentaLocal, leerCuentaLocal } from '@shared/services/auth/cuentaLocal';
import {
  leerEliminacionesPedidas,
  recordarEliminacion,
} from '@shared/services/auth/eliminacionesPedidas';
import { borrarClaveMaestra } from '@shared/services/keys/almacenSeguro';

export interface DependenciasLimpieza {
  /** De estas solicitudes, cuáles se han ejecutado ya. */
  readonly completadas: (solicitudes: readonly string[]) => Promise<readonly string[]>;
  /** Borra la base local y los archivos de una cuenta, y de ninguna otra. */
  readonly borrarContenido: (usuarioId: string) => Promise<void>;
}

/** Devuelve de qué cuentas se ha borrado todo. */
export async function limpiarCuentasEliminadas(
  dependencias: DependenciasLimpieza,
): Promise<readonly string[]> {
  const pedidas = Object.entries(await leerEliminacionesPedidas());
  if (pedidas.length === 0) return [];

  let completadas: ReadonlySet<string>;
  try {
    completadas = new Set(await dependencias.completadas(pedidas.map(([, id]) => id)));
  } catch {
    return [];
  }

  const limpias: string[] = [];
  for (const [usuarioId, solicitudId] of pedidas) {
    if (!completadas.has(solicitudId)) continue;
    try {
      // Las claves primero: sin ellas, lo que quede ya no lo abre nadie. Solo las suyas, y
      // sin cerrar las que haya abiertas: puede estar dentro otra persona.
      await borrarClaveMaestra(usuarioId);
      if ((await leerCuentaLocal())?.usuario.id === usuarioId) await borrarCuentaLocal();
      await dependencias.borrarContenido(usuarioId);
      // Lo último: si algo falla antes, se vuelve a intentar.
      await recordarEliminacion(usuarioId, null);
      limpias.push(usuarioId);
    } catch {
      // No se registra: el error puede llevar rutas de archivo (invariante 2).
    }
  }
  return limpias;
}
