// Lo que recibe la pantalla de cualquier parada del taller.
import type { Referencia } from '@shared/services/contenido/referencia';

import type { Predicacion } from '../models/predicacion';
import type { Parada } from '../use-cases/paradas';

export interface PropsDeParada {
  /** Como esté guardada ahora: puede cambiar en otro teléfono mientras se mira. */
  readonly predicacion: Predicacion;
  /** Al abrirse y cada vez que cambia si hay algo que se perdería al salir. */
  readonly alTocar: (sinGuardar: boolean) => void;
  /** Abre un pasaje en la Biblia. Al cerrarlo se vuelve aquí, que sigue igual. */
  readonly alLeer?: ((pasaje: Referencia) => void) | undefined;
  /** Va a otra parada, en el sitio de esta: volver lleva siempre al camino. */
  readonly alIr: (parada: Parada) => void;
  /** Al camino. */
  readonly alVolver: () => void;
}
