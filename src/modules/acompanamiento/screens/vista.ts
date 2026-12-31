// Lo que recibe cada pantalla que se abre sobre la ficha de alguien.
import type { Referencia } from '@shared/services/contenido/referencia';

import type { VistaDeAcompanar } from '../models/vistas';
import type { LoDeLaAgenda } from '../use-cases/hojas';

export interface PropsVista {
  readonly persona: { readonly id: string; readonly nombre: string };
  /** Donde está el teléfono. */
  readonly hoy: string;
  /**
   * Lo suyo de la agenda que se le puede enseñar. `null` si no se ha podido abrir entera: entonces
   * no se sabe qué ve, y no se dice.
   */
  readonly agenda: LoDeLaAgenda | null;
  /** Otra encima. Al cerrarla se vuelve a esta. */
  readonly alAbrir: (vista: VistaDeAcompanar) => void;
  readonly alVolver: () => void;
  /** Lee un pasaje en la Biblia. */
  readonly alLeer: (pasaje: Referencia) => void;
  /** Hay algo escrito sin guardar. */
  readonly alTocar: (sinGuardar: boolean) => void;
}
