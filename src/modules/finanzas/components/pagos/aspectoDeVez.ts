// El icono y el color de lo que vuelve cada cierto tiempo, sea de lo que sea.
import type { Fijo } from '../../models/finanzas';
import type { Compromiso } from '../../use-cases/pagos';
import { ASPECTO_DE_PAGO, ASPECTO_DE_TIPO, aspectoDeCategoria, type Aspecto } from '../aspecto';

/**
 * De un pago fijo manda su clase. Lo que se da se ve como en los movimientos, sea de la clase que
 * sea; y de «otro», que no dice nada, dice más en qué se gasta.
 */
export function aspectoDePago(que: Compromiso['que'], categoria: Compromiso['categoria']): Aspecto {
  if (categoria === 'generosidad') return aspectoDeCategoria(categoria);
  if (que !== null && que !== 'otro') return ASPECTO_DE_PAGO[que];
  return categoria === null || categoria === 'otros'
    ? ASPECTO_DE_PAGO.otro
    : aspectoDeCategoria(categoria);
}

const aspectoDeIngreso = (categoria: string | null): Aspecto =>
  aspectoDeCategoria(categoria ?? 'otrosIngresos');

export const aspectoDeFijo = ({ de, que, categoria }: Fijo): Aspecto =>
  de === 'ingreso' ? aspectoDeIngreso(categoria) : aspectoDePago(que, categoria);

export function aspectoDeCompromiso({ de, que, categoria }: Compromiso): Aspecto {
  if (de === 'aporte') return ASPECTO_DE_TIPO.aporte;
  if (de === 'ingreso') return aspectoDeIngreso(categoria);
  return aspectoDePago(que, categoria);
}
