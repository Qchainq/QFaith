// El final de un capítulo que se está leyendo por algo de fuera: hoy, la lectura de un plan.
//
// La Biblia no sabe qué es ni de quién. Deja el sitio, y ofrece lo que solo ella puede hacer.
import type { ReactNode } from 'react';

import type { Capitulo } from './biblia';

/** Lo que puede pedirle a la Biblia lo que se pone al final. */
export interface AccionesAlAcabar {
  /** Lo da por leído también aquí, si hoy no lo estaba ya. */
  readonly alDarPorLeido: () => Promise<void>;
  /** Abre otro capítulo sin dejar aquello por lo que se vino: al volver, se vuelve allí. */
  readonly alIr: (capitulo: Capitulo, versiculo?: number) => void;
  /** Vuelve a donde se pidió. `null` si se abrió desde la propia Biblia. */
  readonly alCerrar: (() => void) | null;
}

export interface LoDelFinal {
  /**
   * Por dónde se va: «Lectura de hoy · 1 de 3». Se ve abajo mientras se lee, donde los demás
   * capítulos tienen «Marcar como leído»: dos maneras de marcar lo mismo serían una de más.
   */
  readonly rotulo: string;
  /** Lo que va debajo del texto. */
  readonly pie: (acciones: AccionesAlAcabar) => ReactNode;
}

/**
 * Lo del final de ese capítulo, o `null` si no es de nada.
 *
 * @param pedida La lectura por la que se abrió, si se abrió por una (`PorSeguir.lectura`).
 */
export type AlAcabar = (capitulo: Capitulo, pedida: string | undefined) => LoDelFinal | null;
