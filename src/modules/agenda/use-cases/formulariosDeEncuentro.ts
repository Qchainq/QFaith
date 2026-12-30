// Lo que hay en los formularios de una reunión, tal como se escribe.
import { z } from 'zod';

import type { DeQue, LoDeLaVez } from './encuentros';

/**
 * De qué era. No se escribe: va en el borrador para que, si la cita se borra mientras tanto,
 * lo que se dejó a medias siga diciendo de qué es.
 */
const DE_QUE_ERA = {
  titulo: z.string().default(''),
  deLaCita: z.array(z.string()).default([]),
};
const deQueEra = (de: Pick<DeQue, 'titulo' | 'personas'>) => ({
  titulo: de.titulo,
  deLaCita: [...de.personas],
});

/** Lo que se habló en una cita. */
export const esquemaNotas = z.object({ ...DE_QUE_ERA, notas: z.string() });
export type FormularioNotas = z.infer<typeof esquemaNotas>;

export const formularioDeNotas = (
  de: Pick<DeQue, 'titulo' | 'personas'>,
  lo: Pick<LoDeLaVez, 'notas'> | null,
): FormularioNotas => ({ ...deQueEra(de), notas: lo?.notas ?? '' });

export const esquemaAcuerdo = z.object({
  ...DE_QUE_ERA,
  que: z.string(),
  /** Vacío es uno mismo. */
  quien: z.string(),
  /** Vacío si no se dijo. */
  paraCuando: z.string(),
});
export type FormularioAcuerdo = z.infer<typeof esquemaAcuerdo>;

export const formularioDeAcuerdo = (de: Pick<DeQue, 'titulo' | 'personas'>): FormularioAcuerdo => ({
  ...deQueEra(de),
  que: '',
  quien: '',
  paraCuando: '',
});

/** Una charla que no estaba apuntada. */
export const esquemaCharla = z.object({
  dia: z.string(),
  /** Separadas con comas. */
  personas: z.string(),
  notas: z.string(),
});
export type FormularioCharla = z.infer<typeof esquemaCharla>;

export const charlaNueva = (hoy: string, con = ''): FormularioCharla => ({
  dia: hoy,
  personas: con,
  notas: '',
});
export const formularioDeCharla = ({
  dia,
  personas,
  notas,
}: Pick<LoDeLaVez, 'dia' | 'personas' | 'notas'>): FormularioCharla => ({
  dia,
  personas: personas.join(', '),
  notas,
});
