// Lo que dice algo de la Biblioteca, abierto en el momento de enseñarlo.
import type { LlaveDeContenido } from '@shared/services/contenido/abrirContenido';
import { describirContenido } from '@shared/services/contenido/describirContenido';
import type { Referencia } from '@shared/services/contenido/referencia';

import { TIPO_DEL_ORIGINAL, type Pieza } from '../models/biblioteca';

export interface PiezaAbierta {
  readonly titulo: string;
  readonly texto: string;
  /** De una nota de la Biblia, el suyo: hace de título. */
  readonly referencia: Referencia | null;
  /** Lo que se fue anotando, de lo primero a lo último. */
  readonly avances: readonly string[];
}

/** Lo que no se puede abrir sale vacío: se ve que está, y de cuándo es. */
export function abrirPieza(
  llave: LlaveDeContenido,
  { origen, registro, avances }: Pieza,
): PiezaAbierta {
  const { titulo, texto, referencia } = describirContenido(llave, {
    ...registro,
    tipo: TIPO_DEL_ORIGINAL[origen],
  });
  return {
    titulo,
    texto,
    referencia,
    avances: avances.map(
      (avance) => describirContenido(llave, { ...avance, tipo: 'prayer_updates' }).texto,
    ),
  };
}

/** Todo junto, para mirar de qué habla. */
export const loQueDice = ({ titulo, texto, avances }: PiezaAbierta): string =>
  [titulo, texto, ...avances].join('\n');
