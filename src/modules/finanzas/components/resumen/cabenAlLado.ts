// Si varias cifras caben una al lado de otra sin encogerse ni cortarse.

/** Lo que ocupa cada carácter respecto al tamaño: los dígitos van todos igual de anchos. */
const ANCHO_POR_CARACTER = 0.59;

export function cabenAlLado(
  cifras: readonly string[],
  {
    ancho,
    hueco,
    tamano,
  }: {
    /** El de todas juntas. */
    readonly ancho: number;
    /** El que se deja entre una y otra. */
    readonly hueco: number;
    /** El de la letra, ya crecida. */
    readonly tamano: number;
  },
): boolean {
  if (cifras.length === 0) return true;
  const paraCadaUna = (ancho - hueco * (cifras.length - 1)) / cifras.length;
  return cifras.every((una) => una.length * tamano * ANCHO_POR_CARACTER <= paraCadaUna);
}
