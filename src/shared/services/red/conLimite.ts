// Lo que se pide a la red tiene un límite.
//
// `fetch` no lo tiene. Con mala cobertura una petición puede quedarse esperando para
// siempre, y todo lo que venga detrás —la ronda de sincronización, los archivos por
// subir— espera con ella hasta que se cierre la aplicación.
import { configuracion } from '@shared/constants/configuracion';

/**
 * Hace algo contra la red y, si no ha terminado a tiempo, lo corta y falla con
 * `alAgotarse`.
 *
 * Dentro va todo, también leer la respuesta: se puede cortar después de empezar a llegar.
 * No basta con avisar por `corte`: quien lo recibe podría no hacerle caso.
 */
export async function conLimite<T>(
  limiteMs: number,
  tarea: (corte: AbortSignal) => Promise<T>,
  alAgotarse: () => Error,
): Promise<T> {
  const corte = new AbortController();
  let temporizador: ReturnType<typeof setTimeout> | undefined;
  const limite = new Promise<never>((_, rechazar) => {
    temporizador = setTimeout(() => {
      rechazar(alAgotarse());
      corte.abort();
    }, limiteMs);
  });
  try {
    return await Promise.race([tarea(corte.signal), limite]);
  } finally {
    clearTimeout(temporizador);
  }
}

/** Uno grande tarda más: cortarlo siempre al mismo tiempo sería no poder con él nunca. */
export const limiteParaUnArchivo = (bytes: number): number =>
  configuracion.red.limiteMs + (bytes / configuracion.red.bytesPorSegundo) * 1000;
