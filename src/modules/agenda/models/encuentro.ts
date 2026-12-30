// Lo de una vez con alguien: los puntos por tratar y lo que se habló.
//
// De una reunión que se repite hay uno por cada día, y solo de los días en que se ha escrito
// algo. Va aparte de la cita porque es de otra vida: la cita dice cuándo se ven, y esto se
// llena antes, durante y después, a la vez que otro teléfono puede estar cambiando la hora.
//
// Lleva copiado cómo se llamaba la cita y con quién era. Si la cita se borra, lo que se habló
// sigue ahí, y sigue diciendo de qué era.
import { z } from 'zod';

import { esquemaDia } from '@shared/services/contenido/agenda';
import { esquemaPasos } from '@shared/services/contenido/lider';
import type { Guardado } from '@shared/services/contenido/repositorioCifrado';

import {
  LARGO_DE_LAS_NOTAS,
  LARGO_DE_UN_NOMBRE,
  LARGO_DEL_TITULO,
  MAXIMO_DE_PERSONAS,
} from './apunte';

export const esquemaContenidoEncuentro = z.object({
  /** El de la cita, o vacío si no hubo ninguna: una charla que no estaba apuntada. */
  apunteId: z.string().max(64),
  /** El día de esa vez. */
  dia: esquemaDia,
  titulo: z.string().max(LARGO_DEL_TITULO).catch(''),
  personas: z.array(z.string().max(LARGO_DE_UN_NOMBRE)).max(MAXIMO_DE_PERSONAS).catch([]),
  /** Lo que se quiere tratar. Marcado, ya se trató. */
  puntos: esquemaPasos,
  /** Lo que se habló. */
  notas: z.string().max(LARGO_DE_LAS_NOTAS),
});
export type ContenidoEncuentro = z.infer<typeof esquemaContenidoEncuentro>;

export type Encuentro = Readonly<Guardado<ContenidoEncuentro>>;

/** De qué vez de qué cita. */
export type CualVez = Pick<ContenidoEncuentro, 'apunteId' | 'dia'>;

export const puntosPorTratar = ({ puntos }: Pick<Encuentro, 'puntos'>): number =>
  puntos.filter(({ hecho }) => !hecho).length;
