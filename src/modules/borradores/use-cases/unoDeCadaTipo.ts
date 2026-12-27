// Qué enseñar cuando hay varias cosas a medias.
import type { Pendiente } from '../models/borrador';

/**
 * Lo más reciente de cada formulario.
 *
 * Dos entradas del diario a medias serían dos botones iguales, sin forma de
 * saber cuál es cuál sin enseñar lo escrito. Al terminar una, sale la otra.
 */
export function unoDeCadaTipo(pendientes: readonly Pendiente[]): readonly Pendiente[] {
  return pendientes.filter(
    ({ tipo }, indice) => pendientes.findIndex((otro) => otro.tipo === tipo) === indice,
  );
}
