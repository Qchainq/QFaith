// Las tareas por el orden en que conviene mirarlas: lo que más corre, primero.
//
// Las que esperan a otra van aparte: en medio de lo que sí se puede hacer, solo estorban.
import type { Prioridad } from '@shared/services/contenido/agenda';

import type { Renglon } from '../../models/renglon';
import type { Tareas } from '../reunirDias';

export const GRUPOS = ['deAntes', 'paraHoy', 'masAdelante', 'sinDia'] as const;
export type Grupo = (typeof GRUPOS)[number];

export interface PorHacer {
  /** Los que tienen algo. */
  readonly grupos: readonly { readonly grupo: Grupo; readonly renglones: readonly Renglon[] }[];
  /** Las que no se pueden empezar hasta que otra acabe. */
  readonly esperan: readonly Renglon[];
}

const TURNO: Readonly<Record<Prioridad, number>> = {
  urgente: 0,
  importante: 1,
  normal: 2,
  baja: 3,
};
const turnoDe = ({ prioridad = 'normal' }: Renglon): number => TURNO[prioridad];

export function porHacer(tareas: Tareas): PorHacer {
  const esperan: Renglon[] = [];
  const grupos = GRUPOS.flatMap((grupo) => {
    const sePueden = tareas[grupo].filter((una) => {
      if (una.espera !== undefined) esperan.push(una);
      return una.espera === undefined;
    });
    // Ya vienen por su día y su hora: entre las que corren lo mismo, se queda ese orden.
    const renglones = sePueden.sort((una, otra) => turnoDe(una) - turnoDe(otra));
    return renglones.length === 0 ? [] : [{ grupo, renglones }];
  });
  return { grupos, esperan };
}
