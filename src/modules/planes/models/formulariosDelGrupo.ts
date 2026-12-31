// Lo que se escribe en la lectura en grupo, tal como está en sus campos. También es lo que se
// guarda si se deja a medias.
import { z } from 'zod';

export const esquemaFormularioPensamiento = z.object({ texto: z.string() });
export type FormularioPensamiento = z.infer<typeof esquemaFormularioPensamiento>;

export const esquemaFormularioReunion = z.object({
  titulo: z.string(),
  dia: z.string(),
  hora: z.string(),
  /** Mientras no se toquen no hay ninguno: son los del día que se elija. */
  puntos: z
    .array(z.object({ id: z.string(), texto: z.string(), hecho: z.boolean() }))
    .readonly()
    .nullable(),
});
export type FormularioReunion = z.infer<typeof esquemaFormularioReunion>;
