// Cómo se nombra desde fuera una meta.
//
// El identificador la señala, y `CLAVE_NUEVO`, una por escribir. Detrás de «nueva:» va lo que
// ya se ha elegido en la sugerencia: se abre rellena, y solo falta guardarla.
import { CLASES_DE_META, type ClaseDeMeta } from './meta';

const SUGERIDA = 'nueva:';

export const claveDeSugerida = (clase: ClaseDeMeta): string => `${SUGERIDA}${clase}`;

/** De qué clase es la sugerencia, o `null` si lo que se nombra es otra cosa. */
export function leerSugerida(clave: string): ClaseDeMeta | null {
  if (!clave.startsWith(SUGERIDA)) return null;
  const clase = clave.slice(SUGERIDA.length);
  return CLASES_DE_META.find((una) => una === clase) ?? null;
}
