// Lo que se escribe al contar un avance propio, mientras está a medias.
import { z } from 'zod';

export const esquemaFormularioAvance = z.object({
  texto: z.string(),
  dia: z.string(),
  objetivoId: z.string(),
  compartido: z.boolean(),
});
export type FormularioAvance = Readonly<z.infer<typeof esquemaFormularioAvance>>;
