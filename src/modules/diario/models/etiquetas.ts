// Las etiquetas del diario, juntas las que son la misma escrita de dos maneras.
import { palabrasDe } from '@shared/services/contenido/palabras';

/** Lo que tienen en común «Familia», «familia» y «#familia». */
export const claveDeEtiqueta = (etiqueta: string): string =>
  palabrasDe(etiqueta).join(' ') || etiqueta;

export interface Etiqueta {
  readonly clave: string;
  /** Como se escribió la última vez. */
  readonly nombre: string;
  /** Los identificadores de las entradas que la llevan. */
  readonly entradas: ReadonlySet<string>;
}

/** Las más usadas, delante. Las entradas llegan de la más reciente a la más antigua. */
export function agruparEtiquetas(
  entradas: Iterable<readonly [id: string, etiquetas: readonly string[]]>,
): readonly Etiqueta[] {
  const porClave = new Map<string, { nombre: string; entradas: Set<string> }>();
  for (const [id, etiquetas] of entradas) {
    for (const nombre of etiquetas) {
      const clave = claveDeEtiqueta(nombre);
      const grupo = porClave.get(clave);
      if (grupo === undefined) porClave.set(clave, { nombre, entradas: new Set([id]) });
      else grupo.entradas.add(id);
    }
  }
  return [...porClave]
    .map(([clave, grupo]) => ({ clave, ...grupo }))
    .sort((a, b) => b.entradas.size - a.entradas.size || a.clave.localeCompare(b.clave));
}
