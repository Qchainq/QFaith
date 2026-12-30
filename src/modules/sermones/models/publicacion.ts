// Lo que escribe quien publica un sermón de la iglesia. Va en claro: lo lee quien está en ella.
import { z } from 'zod';

import { esquemaReferencia } from '@shared/services/contenido/referencia';

export const esquemaFormularioPublicacion = z.object({
  /** Con el que se guardará. Repetir la petición con el mismo no publica otro. */
  id: z.string(),
  titulo: z.string(),
  quienPredico: z.string(),
  /** `AAAA-MM-DD`, o vacío. */
  fecha: z.string(),
  pasajes: z.array(esquemaReferencia),
  /** El que se está escribiendo y todavía no se ha añadido. */
  pasaje: z.string(),
  /** Los que alguien escribió de otra manera y no se entienden: se quedan como están. */
  sueltos: z.array(z.string()),
  resumen: z.string(),
  video: z.string(),
  audio: z.string(),
  /** Si no, es un borrador: solo lo ve quien lidera la iglesia. */
  publicado: z.boolean(),
});
export type FormularioPublicacion = z.infer<typeof esquemaFormularioPublicacion>;
