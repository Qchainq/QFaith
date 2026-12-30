// Lo que se escribe al apuntar una ilustración, y cómo se guarda.
import type { TFunction } from 'i18next';
import { z } from 'zod';

import { pasajesAlGuardar } from '@modules/biblia/use-cases/enlazarPasajes';
import { esquemaReferencia } from '@shared/services/contenido/referencia';

import type { BorradorIlustracion, Ilustracion } from '../models/predicacion';

export const esquemaFormularioIlustracion = z.object({
  titulo: z.string(),
  texto: z.string(),
  pasajes: z.array(esquemaReferencia),
  /** El que se está escribiendo, sin añadir todavía. */
  pasaje: z.string(),
});
export type FormularioIlustracion = z.infer<typeof esquemaFormularioIlustracion>;

export const formularioDeIlustracion = (
  ilustracion: Ilustracion | undefined,
): FormularioIlustracion => ({
  titulo: ilustracion?.titulo ?? '',
  texto: ilustracion?.texto ?? '',
  pasajes: ilustracion?.pasajes ?? [],
  pasaje: '',
});

/** Lanza si queda un pasaje a medias que no se sabe cuál es. */
export const ilustracionEscrita = (
  t: TFunction,
  { titulo, texto, ...pasajes }: FormularioIlustracion,
): Omit<BorradorIlustracion, 'id' | 'marca'> => ({
  titulo,
  texto,
  pasajes: pasajesAlGuardar(t, pasajes),
});
