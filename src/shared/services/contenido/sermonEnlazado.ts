// El sermón del que habla una entrada del diario.
import { z } from 'zod';

export const esquemaSermonEnlazado = z.union([
  z.object({
    sermonId: z.string().min(1),
    /** Lo publica la iglesia: sin conexión, o al dejarla, no se podría saber cuál es. */
    titulo: z.string(),
  }),
  // De una nota propia no se copia nada: está en el teléfono, y al borrarla se va entera.
  z.object({ notaId: z.string().min(1) }),
]);

/** O el que publicó la iglesia o, si no hay ninguno, una nota propia. */
export type SermonEnlazado = Readonly<z.infer<typeof esquemaSermonEnlazado>>;

/** Uno que no se entienda no deja sin abrir lo demás. */
export const sermonGuardado = esquemaSermonEnlazado.nullable().catch(null);
