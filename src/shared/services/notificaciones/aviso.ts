// Cuándo quiere alguien que se le recuerde algo suyo: una oración, un propósito.
//
// Va dentro de lo cifrado, y no en una columna: a qué hora ora una persona no lo
// necesita nadie más que su teléfono, que es quien avisa.
import { z } from 'zod';

import { esDia } from '@shared/i18n/calendario';

const DIAS_DE_LA_SEMANA = 7;

/** De 1, lunes, a 7, domingo (ISO 8601). */
export const esquemaDias = z
  .array(z.number().int().min(1).max(DIAS_DE_LA_SEMANA))
  .max(DIAS_DE_LA_SEMANA);

export const sonTodos = (dias: readonly number[]): boolean => dias.length === DIAS_DE_LA_SEMANA;

export const esquemaAviso = z.object({
  /** Hora local, `HH:MM`. */
  hora: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  /** Vacío es cada día. */
  dias: esquemaDias,
  /** `AAAA-MM-DD`. Con ella suena esa vez y ninguna más. */
  fecha: z.string().refine(esDia).nullable(),
});
export type Aviso = z.infer<typeof esquemaAviso>;

/** Tal como se lee de lo guardado: uno que no se entienda no deja sin abrir lo demás. */
export const avisoGuardado = esquemaAviso.nullable().catch(null);
