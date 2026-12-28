// Lo que lleva un formulario del que se puede colgar un archivo antes de guardarlo.
import { z } from 'zod';

export const CAMPOS_DE_ADJUNTOS = {
  /**
   * Con el que se guardará. Hace falta desde el principio: sin él, una foto no
   * tendría de qué colgar.
   */
  id: z.string().default(''),
  /** Haber puesto una foto también es haber empezado. */
  conAdjuntos: z.boolean().default(false),
};
