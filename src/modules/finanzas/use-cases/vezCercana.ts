// Si lo que se apunta es un pago que estaba pendiente cerca de ese día.
import { moverDia } from '@shared/i18n/calendario';

import type { ContenidoMovimiento, Finanzas } from '../models/finanzas';
import type { Libro } from './libro';
import { vecesEntre, vezQueSeParece, type Vez } from './pagos';

/** De sobra para lo que `vezQueSeParece` da por cerca. */
const ALREDEDOR = 15;

export const vezCercana = (
  movimiento: ContenidoMovimiento,
  finanzas: Finanzas,
  libro: Libro,
  hoy: string,
): Vez | null =>
  vezQueSeParece(
    movimiento,
    vecesEntre(finanzas, libro, {
      desde: moverDia(movimiento.dia, -ALREDEDOR),
      hasta: moverDia(movimiento.dia, ALREDEDOR),
      hoy,
    }),
  );
