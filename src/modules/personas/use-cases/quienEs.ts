// De quién es un nombre escrito en una cita o en una oración.
//
// Se escribe «Marta» y en la lista pone «Marta Ruiz»: es ella. Si hay dos Martas no se sabe
// cuál, y entonces no se pone en la ficha de ninguna: ver en la de alguien lo que se habló
// con otra persona es peor que no verlo. Tampoco si una se llamó «Marta» a secas hasta que
// llegó la otra: por eso mismo se le puso el apellido.
import { palabrasDe } from '@shared/services/contenido/palabras';

import type { Persona } from '../models/persona';

type ConNombre = Pick<Persona, 'id' | 'nombre' | 'nombresDeAntes'>;

/** Como se comparan dos nombres: sin tildes, mayúsculas ni espacios de más. */
export const seguido = (nombre: string): string => palabrasDe(nombre).join(' ');

export interface Reconocido<P> {
  /** Las que se llaman así. Casi siempre una o ninguna; varias si se llaman igual del todo. */
  readonly suyas: readonly P[];
  /** Cuando podría ser de varias y no se sabe de cuál, todas ellas. */
  readonly dudosas: readonly P[];
}

export function crearReconocer<P extends ConNombre>(
  personas: readonly P[],
): (escrito: string) => Reconocido<P> {
  /** Por el nombre entero, el de ahora o uno de antes. */
  const iguales = new Map<string, P[]>();
  /** Los de ahora: quien se llama «Marta» sin más es Marta, haya las que haya. */
  const deAhora = new Set<string>();
  /** Por el principio de cada nombre, o entero, en palabras enteras: «Mar» no es Marta. */
  const empiezan = new Map<string, P[]>();
  const poner = (donde: Map<string, P[]>, como: string, persona: P): void => {
    const ya = donde.get(como);
    if (ya === undefined) donde.set(como, [persona]);
    // Las de una misma van seguidas: con mirar la última basta para no repetirla.
    else if (ya.at(-1) !== persona) ya.push(persona);
  };
  for (const persona of personas) {
    for (const [cual, nombre] of [persona.nombre, ...persona.nombresDeAntes].entries()) {
      const palabras = palabrasDe(nombre);
      if (palabras.length === 0) continue;
      poner(iguales, palabras.join(' '), persona);
      if (cual === 0) deAhora.add(palabras.join(' '));
      for (let cuantas = 1; cuantas <= palabras.length; cuantas += 1) {
        poner(empiezan, palabras.slice(0, cuantas).join(' '), persona);
      }
    }
  }
  return (escrito) => {
    const buscado = seguido(escrito);
    if (deAhora.has(buscado)) return { suyas: iguales.get(buscado) ?? [], dudosas: [] };
    const varias = empiezan.get(buscado) ?? [];
    return varias.length > 1 ? { suyas: [], dudosas: varias } : { suyas: varias, dudosas: [] };
  };
}

/** Las que se llaman así. Lo que podría ser de varias no es de ninguna. */
export type QuienEs<P> = (escrito: string) => readonly P[];

export function crearQuienEs<P extends ConNombre>(personas: readonly P[]): QuienEs<P> {
  const reconocer = crearReconocer(personas);
  return (escrito) => reconocer(escrito).suyas;
}

/** ¿Está entre los que se nombran? */
export const estaEntre = <P extends ConNombre>(
  { id }: Pick<P, 'id'>,
  nombres: readonly string[],
  quienEs: QuienEs<P>,
): boolean => nombres.some((nombre) => quienEs(nombre).some((persona) => persona.id === id));
