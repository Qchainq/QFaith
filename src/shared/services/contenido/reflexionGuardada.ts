// De qué es una reflexión del diario: de un pasaje, o de los días que se dejan atrás.
import { z } from 'zod';

import { esquemaReferencia } from './referencia';

export const esquemaDeQueEsLaReflexion = z.discriminatedUnion('de', [
  z.object({ de: z.literal('pasaje'), pasaje: esquemaReferencia }),
  /** De la semana que acababa el día de la entrada. */
  z.object({ de: z.literal('semana') }),
]);

export type DeQueEsLaReflexion = Readonly<z.infer<typeof esquemaDeQueEsLaReflexion>>;

/**
 * Casi ninguna entrada lo lleva, y entonces no se dice nada. Uno que no se entienda no deja sin
 * abrir lo demás.
 */
export const reflexionGuardada = esquemaDeQueEsLaReflexion.optional().catch(undefined);
