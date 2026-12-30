// De quién es un nombre escrito en una cita o en una oración.
//
// Se escribe «Marta» y en la lista pone «Marta Ruiz»: es ella. Si hay dos Martas no se sabe
// cuál, y entonces no se pone en la ficha de ninguna: ver en la de alguien lo que se habló
// con otra persona es peor que no verlo.
import { palabrasDe } from '@shared/services/contenido/palabras';

import type { Persona } from '../models/persona';

type ConNombre = Pick<Persona, 'id' | 'nombre' | 'nombresDeAntes'>;

const seguido = (nombre: string): string => palabrasDe(nombre).join(' ');

/** Las que se llaman así. Casi siempre una o ninguna; varias si se llaman igual del todo. */
export type QuienEs<P> = (escrito: string) => readonly P[];

export function crearQuienEs<P extends ConNombre>(personas: readonly P[]): QuienEs<P> {
  const conocidas = personas.map((persona) => ({
    persona,
    nombres: [persona.nombre, ...persona.nombresDeAntes].map(seguido).filter((uno) => uno !== ''),
  }));
  return (escrito) => {
    const buscado = seguido(escrito);
    if (buscado === '') return [];
    const iguales = conocidas.filter(({ nombres }) => nombres.includes(buscado));
    if (iguales.length > 0) return iguales.map(({ persona }) => persona);
    // Por palabras enteras: «Mar» no es Marta.
    const empiezan = conocidas.filter(({ nombres }) =>
      nombres.some((nombre) => nombre.startsWith(`${buscado} `)),
    );
    return empiezan.length === 1 ? empiezan.map(({ persona }) => persona) : [];
  };
}

/** ¿Está entre los que se nombran? */
export const estaEntre = <P extends ConNombre>(
  { id }: Pick<P, 'id'>,
  nombres: readonly string[],
  quienEs: QuienEs<P>,
): boolean => nombres.some((nombre) => quienEs(nombre).some((persona) => persona.id === id));
