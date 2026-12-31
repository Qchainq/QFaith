// Lo que se lee de una cosa en un día de la agenda, venga de donde venga.
import type { Ambito, ClaseDeBloque, Prioridad } from '@shared/services/contenido/agenda';

/** De dónde sale. Cada uno tiene su color y su nombre: el color solo no lo diría. */
export const ORIGENES = [
  'cita',
  'tarea',
  'habito',
  /** Lo que toca leer de un plan. */
  'lectura',
  'oracion',
  'sermon',
  'iglesia',
  'cumple',
  'predicacion',
  'ensenanza',
  /** Algo que hay que hacer para tener lista una de las dos. */
  'paso',
  /** Algo que se paga ese día. Cuánto es se ve en las finanzas, y no aquí. */
  'pago',
] as const;
export type Origen = (typeof ORIGENES)[number];

export interface Renglon {
  readonly de: Origen;
  readonly id: string;
  /** El día en que empieza esta vez. No es el que se mira si dura varios. */
  readonly dia: string;
  readonly titulo: string;
  /** `HH:MM`, o `null` si es todo el día o no la tiene. */
  readonly hora: string | null;
  readonly horaFin: string | null;
  readonly lugar: string;
  /** De una tarea que se le encargó a otra persona, a quién. Vacío si no. */
  readonly encargadaA: string;
  /** `null` en lo que no se marca: a una cita se va, y de una oración no se lleva cuenta. */
  readonly hecho: boolean | null;
  /** Lo que dura varios días lleva cuál es y de cuántos. */
  readonly tramo: { readonly cual: number; readonly de: number } | null;
  /** Es de todos los días. Donde se mira más de uno no se enseña: taparía lo demás. */
  readonly deCadaDia: boolean;
  /** De una cita, los puntos que quedan por tratar. Sin ninguno, no está. */
  readonly porTratar?: number;
  /**
   * De un paso, cómo se llama lo que se prepara: él solo dice «Repasarlo». De una lectura, el
   * plan.
   */
  readonly deQue?: string;
  /**
   * De un día de un plan guiado, los minutos que lleva. Se abre en su plan, y no en la Biblia: hay
   * más que leer.
   */
  readonly guiada?: number;
  /**
   * Si ya se pagó. No es `hecho`: para marcarlo hay que decir con qué cuenta y cuánto fue, y eso se
   * hace en las finanzas.
   */
  readonly pagado?: boolean;
  /** Algo a lo que se iba a ir y la iglesia ha cancelado. */
  readonly cancelado?: true;
  // Lo de organizarse. Casi nada lo dice, y entonces no está.
  /** De qué parte de la vida se ha dicho que es. Lo que se sobrentiende: `ambitoDe`. */
  readonly ambito?: Ambito;
  /** De una tarea, si corre más o menos de lo normal. */
  readonly prioridad?: Prioridad;
  /** Es un rato apartado, y para qué. */
  readonly bloque?: ClaseDeBloque;
  /** Los minutos que se tarda en llegar. */
  readonly traslado?: number;
  /** Los minutos que lleva hacerlo. */
  readonly lleva?: number;
  /** De una tarea que no se puede empezar aún, cómo se llama la que tiene que acabar antes. */
  readonly espera?: string;
}

const DE_LA_IGLESIA: ReadonlySet<Origen> = new Set(['iglesia', 'predicacion', 'ensenanza', 'paso']);
const DE_UNO_MISMO: ReadonlySet<Origen> = new Set([
  'habito',
  'lectura',
  'oracion',
  'sermon',
  'pago',
]);
const DE_CADA_BLOQUE: Readonly<Record<ClaseDeBloque, Ambito | null>> = {
  oracion: 'personal',
  estudio: 'personal',
  familia: 'familia',
  descanso: 'personal',
  preparacion: 'ministerio',
  // Lo que hay por hacer es de todo.
  pendientes: null,
};

/** De qué parte de la vida es. `null` si no se ha dicho y no se puede saber. */
export function ambitoDe({
  de,
  ambito,
  bloque,
}: Pick<Renglon, 'de' | 'ambito' | 'bloque'>): Ambito | null {
  if (ambito !== undefined) return ambito;
  if (bloque !== undefined) return DE_CADA_BLOQUE[bloque];
  if (DE_LA_IGLESIA.has(de)) return 'ministerio';
  return DE_UNO_MISMO.has(de) ? 'personal' : null;
}

/** Con esto no se confunden dos en una misma lista. */
export const claveDe = ({ de, id, dia }: Renglon): string => `${de}:${id}:${dia}`;
