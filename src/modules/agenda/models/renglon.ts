// Lo que se lee de una cosa en un día de la agenda, venga de donde venga.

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
  /** Algo a lo que se iba a ir y la iglesia ha cancelado. */
  readonly cancelado?: true;
}

/** Con esto no se confunden dos en una misma lista. */
export const claveDe = ({ de, id, dia }: Renglon): string => `${de}:${id}:${dia}`;
