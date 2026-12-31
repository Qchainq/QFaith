// Lo que se abre sobre la ficha de alguien para trabajar en su proceso.
import type { LugarDeAcompanar } from './claves';

export type VistaDeAcompanar =
  /** Empezar a acompañarla. Con un proceso en marcha, corregir cómo empezó. */
  | { readonly que: 'empezar' }
  /** Por dónde va, y qué suele ayudar ahí. */
  | { readonly que: 'etapa' }
  /** Uno: proponerlo, cambiarlo, o decir en qué ha quedado. */
  | { readonly que: 'objetivo'; readonly id: string | null }
  | { readonly que: 'temas' }
  | {
      readonly que: 'avance';
      readonly id: string | null;
      /** Uno nuevo, de cómo va este objetivo. */
      readonly objetivoId?: string;
    }
  /** Dar por terminado el camino. Con uno que ya terminó, corregir lo que se dijo. */
  | { readonly que: 'cierre'; readonly id?: string }
  /** Uno que ya terminó, por su identificador. */
  | { readonly que: 'terminado'; readonly id: string }
  /** Decir que ahora necesita más cuidado, o que ya no. */
  | { readonly que: 'atencion' }
  /** Las protegidas, detrás del Arca. */
  | { readonly que: 'notas' }
  | { readonly que: 'nota'; readonly id: string | null }
  /** Que participe desde su aplicación, y qué ve cada quien. */
  | { readonly que: 'participar' }
  /** Acompañar bien: límites, confidencialidad y cuándo pedir ayuda. */
  | { readonly que: 'guia' };

/** La que corresponde a algo que quedó a medias. */
export const vistaDe = ({ que, id }: LugarDeAcompanar): VistaDeAcompanar | null => {
  switch (que) {
    case 'empezar':
      return { que };
    case 'cierre':
      return id === null ? { que } : { que, id };
    case 'avance':
    case 'nota':
      return { que, id };
    case 'mio':
      return null;
  }
};
