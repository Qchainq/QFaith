// Al llegar algo de otro teléfono, que lo leído siga siendo lo que se leyó.
//
// Repartir de nuevo en uno y leer en el otro no es un desacuerdo, y no se pregunta. Pero las
// dos cosas viajan por separado y el motor no las abre: es aquí donde se ve que la lectura que
// se dio por leída ya no es la misma.
import { estaViva } from '../models/plan';
import { aMedida } from '../models/planPropio';
import type { RepositorioSeguimiento } from '../repositories/repositorioSeguimiento';

/** Mira los que están en marcha. Devuelve si ha cambiado alguno. */
export async function acomodarPlanes(
  seguimiento: Pick<RepositorioSeguimiento, 'inscripciones' | 'acomodar'>,
): Promise<boolean> {
  let algo = false;
  for (const una of await seguimiento.inscripciones()) {
    const propio = aMedida(una);
    if (propio === null || propio.grupo !== null || !estaViva(una)) continue;
    if (await seguimiento.acomodar(una.id)) algo = true;
  }
  return algo;
}
