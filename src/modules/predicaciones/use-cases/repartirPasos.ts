// Poner un día a cada paso, de aquí a cuando toca.
import { diasEntre } from '@modules/agenda/models/repeticion';
import { moverDia } from '@shared/i18n/calendario';

import type { PasoConDia, Predicacion } from '../models/predicacion';

/**
 * Los que quedan por hacer, repartidos en orden: el primero, hoy, y el último, la víspera.
 * Uno solo va a la víspera. Lo hecho no cambia.
 *
 * Sin fecha, o si ya pasó, no hay entre qué repartir: `null`.
 */
export function repartirPasos(
  pasos: readonly PasoConDia[],
  { hoy, fecha }: { readonly hoy: string; readonly fecha: string | null },
): readonly PasoConDia[] | null {
  if (fecha === null || fecha < hoy) return null;
  const porHacer = pasos.filter(({ hecho }) => !hecho);
  if (porHacer.length === 0) return null;
  // Del primero al último día que se puede usar. Si es hoy mismo, solo hay hoy.
  const hastaLaVispera = Math.max(0, diasEntre(hoy, fecha) - 1);
  const huecos = porHacer.length - 1;
  const dias = new Map(
    porHacer.map(({ id }, i) => [
      id,
      moverDia(hoy, huecos === 0 ? hastaLaVispera : Math.round((i * hastaLaVispera) / huecos)),
    ]),
  );
  return pasos.map((paso) => ({ ...paso, dia: dias.get(paso.id) ?? paso.dia }));
}

/** Un paso en su día. */
export interface PasoEnSuDia {
  readonly predicacion: Predicacion;
  readonly paso: PasoConDia & { readonly dia: string };
}
