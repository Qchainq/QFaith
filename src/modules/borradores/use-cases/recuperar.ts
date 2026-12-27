// Volver a poner en el formulario lo que se dejó a medias.
//
// Entre medias, lo que se estaba editando ha podido cambiar: en otro
// dispositivo, o al decidir entre dos versiones. Ponerlo encima sin más borraría
// ese cambio al guardar, sin que nadie se enterase (invariante 5).
import type { ContenidoBorrador } from '../models/borrador';

export interface Recuperacion<V> extends ContenidoBorrador<V> {
  /** Lo mismo se cambió aquí y allí. Decide quien lo escribió, y hay que decírselo. */
  readonly choca: boolean;
}

const igual = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/**
 * Lo que se cambió en el borrador, sobre lo que hay guardado ahora.
 *
 * Campo a campo: quien estaba con el texto no tocó el título, así que el título
 * es el de ahora.
 */
export function recuperar<V extends Readonly<Record<string, unknown>>>(
  borrador: ContenidoBorrador<V>,
  actual: V,
): Recuperacion<V> {
  let choca = false;
  const valores = Object.fromEntries(
    Object.entries(actual).map(([campo, guardado]) => {
      const antes = borrador.partida[campo];
      const escrito = borrador.valores[campo];
      if (igual(escrito, antes)) return [campo, guardado];
      if (!igual(guardado, antes) && !igual(guardado, escrito)) choca = true;
      return [campo, escrito];
    }),
  ) as V;
  return { partida: actual, valores, choca };
}
