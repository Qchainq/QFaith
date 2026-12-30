// El formulario de una pieza que había antes del taller. Ya no se enseña, pero puede haber
// quien lo dejara a medio escribir: su borrador se lee para no perderlo.
import { z } from 'zod';

import { esquemaAntelacion } from '@shared/services/contenido/agenda';
import { CLASES_DE_PREDICACION } from '@shared/services/contenido/lider';
import { esquemaReferencia } from '@shared/services/contenido/referencia';

/**
 * Vacío es que no estaba puesto, y podía haber algo a medias: una hora sin terminar, un
 * pasaje sin añadir o un paso sin nada.
 */
export const esquemaFormularioDeAntes = z.object({
  titulo: z.string(),
  clase: z.enum(CLASES_DE_PREDICACION),
  fecha: z.string(),
  hora: z.string(),
  aviso: esquemaAntelacion.nullable(),
  lugar: z.string(),
  pasajes: z.array(esquemaReferencia),
  pasaje: z.string(),
  idea: z.string(),
  bosquejo: z.string(),
  pasos: z.array(z.object({ id: z.string(), texto: z.string(), hecho: z.boolean() })),
});
export type FormularioDeAntes = Readonly<z.infer<typeof esquemaFormularioDeAntes>>;
