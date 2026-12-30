// Cómo se nombra desde fuera algo de la agenda.
//
// El identificador solo señala el apunte: se abre para verlo, en su próxima vez. Con el día
// detrás señala el formulario de una de sus veces, que es lo que se queda a medias: cambiar
// la reunión del martes y la del jueves son dos cosas.
import { CLAVE_NUEVO } from '@modules/borradores/models/borrador';

import type { CualApunte } from '../use-cases/gestionAgenda';

const ENTRE = '@';

export const claveDeFormulario = ({ id, dia }: CualApunte): string => `${id}${ENTRE}${dia}`;

/** De qué vez es el formulario, o `null` si lo que se nombra es el apunte. */
export function leerClaveDeFormulario(clave: string): CualApunte | null {
  const donde = clave.indexOf(ENTRE);
  return donde === -1 ? null : { id: clave.slice(0, donde), dia: clave.slice(donde + 1) };
}

const DE_ENCUENTRO = 'encuentro:';

/**
 * Cómo se nombra desde fuera de la agenda lo que se habló con alguien.
 *
 * Detrás va cuál: el identificador del encuentro, para verlo; una vez de una cita —lo mismo
 * que escribe `claveDeFormulario`—, para escribir lo que se habló en ella; o `CLAVE_NUEVO`,
 * para una charla que no estaba apuntada.
 */
export const claveDeEncuentro = (cual: string): string => `${DE_ENCUENTRO}${cual}`;

export const CHARLA_NUEVA = claveDeEncuentro(CLAVE_NUEVO);

/** Cuál es, o `null` si lo que se nombra es un apunte. */
export const leerClaveDeEncuentro = (clave: string): string | null =>
  clave.startsWith(DE_ENCUENTRO) ? clave.slice(DE_ENCUENTRO.length) : null;

const DE_ACUERDO = 'acuerdo:';

/** El formulario de un acuerdo de esa reunión: aparte del de lo que se habló en ella. */
export const claveDeAcuerdo = (cual: string): string => `${DE_ACUERDO}${cual}`;

/** Qué se escribe, y de cuál: una vez de una cita, un encuentro o `CLAVE_NUEVO`. */
export interface QueSeEscribe {
  readonly que: 'charla' | 'notas' | 'acuerdo';
  readonly cual: string;
}

/** Lo que dice la clave de un formulario de `encounters`. */
export function leerQueSeEscribe(clave: string): QueSeEscribe {
  if (clave.startsWith(DE_ACUERDO)) return { que: 'acuerdo', cual: clave.slice(DE_ACUERDO.length) };
  return { que: leerClaveDeFormulario(clave) === null ? 'charla' : 'notas', cual: clave };
}
