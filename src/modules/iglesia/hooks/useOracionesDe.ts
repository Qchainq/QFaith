// Lo que una sola persona ha pedido que ore quien la acompaña. Se lee en su ficha: puede que no
// haya ninguna iglesia de por medio, y entonces no se vería en ningún otro sitio.
import { useMemo } from 'react';

import { cargaFallida, type CargaFallida } from '@shared/errores/fallos';

import type { Recibida } from '../models/compartir';
import { useRecibidas } from './useCompartir';
import { useOrando } from './useOrando';

const NINGUNA: readonly Recibida[] = [];

export interface OracionesDe {
  readonly peticiones: readonly Recibida[];
  /** Las de todas las personas: al marcar una se olvidan las que no estén entre ellas. */
  readonly todas: readonly Recibida[];
  /** Por cuáles se está orando ya. */
  readonly orando: readonly string[];
  /** Hay alguna por la que todavía no: se avisa hasta que se ore por ella o se quite. */
  readonly porOrar: boolean;
  readonly sinCargar: CargaFallida | null;
}

/** `null` si todavía no se sabe qué cuenta es la suya. */
export function useOracionesDe(cuentaId: string | null): OracionesDe {
  const recibidas = useRecibidas({}, cuentaId !== null);
  const orando = useOrando();
  const yaSeOra = orando.data;
  const todas = recibidas.data?.peticiones ?? NINGUNA;
  const peticiones = useMemo(
    () => (cuentaId === null ? NINGUNA : todas.filter(({ deId }) => deId === cuentaId)),
    [todas, cuentaId],
  );
  return {
    peticiones,
    todas,
    orando: yaSeOra ?? [],
    // Sin saber por cuáles se ora no se dice que falte ninguna.
    porOrar:
      yaSeOra !== undefined && peticiones.some(({ peticionId }) => !yaSeOra.includes(peticionId)),
    sinCargar: cuentaId === null ? null : cargaFallida(recibidas),
  };
}
