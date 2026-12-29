// Cómo se nombra desde fuera algo de la agenda.
//
// El identificador solo señala el apunte: se abre para verlo, en su próxima vez. Con el día
// detrás señala el formulario de una de sus veces, que es lo que se queda a medias: cambiar
// la reunión del martes y la del jueves son dos cosas.
import type { CualApunte } from '../use-cases/gestionAgenda';

const ENTRE = '@';

export const claveDeFormulario = ({ id, dia }: CualApunte): string => `${id}${ENTRE}${dia}`;

/** De qué vez es el formulario, o `null` si lo que se nombra es el apunte. */
export function leerClaveDeFormulario(clave: string): CualApunte | null {
  const donde = clave.indexOf(ENTRE);
  return donde === -1 ? null : { id: clave.slice(0, donde), dia: clave.slice(donde + 1) };
}
