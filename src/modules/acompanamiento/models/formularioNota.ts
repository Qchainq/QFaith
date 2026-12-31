// Lo que se escribe en una nota protegida, tal como está en sus campos.
import { z } from 'zod';

import { CONSENTIMIENTOS } from './registros';

export const esquemaFormularioNota = z.object({
  dia: z.string(),
  texto: z.string(),
  /** `null` hasta que se dice. Se puede guardar sin decirlo. */
  consentimiento: z.enum(CONSENTIMIENTOS).nullable(),
  /** Cuándo mirar si todavía hace falta. `null` si no se quiere. */
  repasar: z.string().nullable(),
});
export type FormularioNota = z.infer<typeof esquemaFormularioNota>;
