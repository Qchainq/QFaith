// Lo que se escribe largo de un proceso, tal como está en sus campos. También es lo que se
// guarda si se deja a medias.
import { z } from 'zod';

import { ETAPAS } from './etapas';
import { CLASES_DE_AVANCE, MOTIVOS_DE_CIERRE } from './registros';

export const esquemaFormularioInicio = z.object({
  inicio: z.string(),
  puntoDePartida: z.string(),
  /** Solo al empezar: después se cambia en su sitio, y queda en la historia. */
  etapa: z.enum(ETAPAS).nullable(),
});
export type FormularioInicio = z.infer<typeof esquemaFormularioInicio>;

export const esquemaFormularioAvance = z.object({
  dia: z.string(),
  texto: z.string(),
  que: z.enum(CLASES_DE_AVANCE),
  objetivoId: z.string(),
});
export type FormularioAvance = z.infer<typeof esquemaFormularioAvance>;

export const esquemaFormularioCierre = z.object({
  /** `null` hasta que se elige. */
  motivo: z.enum(MOTIVOS_DE_CIERRE).nullable(),
  dia: z.string(),
  balance: z.string(),
  palabras: z.string(),
  /** De los que siguen en pie, los que se cierran, por su identificador. */
  quedan: z.record(z.string(), z.enum(['logrado', 'dejado'])),
  temasHablados: z.boolean(),
});
export type FormularioCierre = z.infer<typeof esquemaFormularioCierre>;
