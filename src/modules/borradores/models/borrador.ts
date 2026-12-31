// Lo que se deja a medio escribir.
//
// Un teléfono con poca memoria cierra una aplicación en cuanto se mira otra. Lo
// que alguien estaba contando solo existía en la pantalla, y se perdía. Un
// borrador es la copia de ese formulario: cifrada, en este teléfono y en ningún
// otro sitio. No es contenido guardado, porque nadie ha dicho todavía que lo sea.
import type { TipoContenido } from '@shared/services/contenido/catalogo';

/** Los formularios donde se escribe largo, que es donde duele perderlo. */
export const TIPOS_CON_BORRADOR = [
  'journal_entries',
  'prayers',
  'prayer_updates',
  'memorials',
  'sermon_notes',
  'bible_notes',
  'reading_progress',
  'user_reading_plans',
  'spiritual_pulses',
  'habits',
  'goals',
  'sermon_actions',
  'agenda_items',
  'agenda_plans',
  'encounters',
  'people',
  'accompaniment_records',
  'finance_records',
  'teachings',
  'ai_messages',
] as const satisfies readonly TipoContenido[];

export type TipoConBorrador = (typeof TIPOS_CON_BORRADOR)[number];

export const tieneBorrador = (tipo: string): tipo is TipoConBorrador =>
  (TIPOS_CON_BORRADOR as readonly string[]).includes(tipo);

/**
 * Así empieza lo que la aplicación recuerda por su cuenta y no es un formulario: por dónde
 * iba el cronómetro de una predicación. Se guarda igual, y no se ofrece terminarlo.
 */
export const CLAVE_INTERNA = 'interno:';

/** Con qué se abre el formulario de algo que todavía no existe. */
export const CLAVE_NUEVO = 'nuevo';

/** De qué formulario es un borrador. No dice qué hay escrito en él. */
export interface LugarDeBorrador {
  readonly tipo: TipoConBorrador;
  /** El identificador del registro que se editaba, o la clave de uno nuevo. */
  readonly clave: string;
}

/**
 * Un formulario que se quedó a medias, y que Inicio ofrece terminar.
 *
 * El mensaje a la IA no: dejarlo sin enviar es lo normal, su campo está siempre a la
 * vista y recordárselo a alguien sería empujar a hablar con ella.
 */
export interface Pendiente extends LugarDeBorrador {
  readonly tipo: Exclude<TipoConBorrador, 'ai_messages'>;
}

export interface ContenidoBorrador<V> {
  /** Lo que había al abrir el formulario: dice qué es lo que se cambió. */
  readonly partida: V;
  readonly valores: V;
}

export interface LecturaBorrador<V> {
  /** `null` si no hay nada a medias, o si lo que hay no se puede abrir. */
  readonly contenido: ContenidoBorrador<V> | null;
  /** Hay algo a medias que aquí no se puede abrir. No es lo mismo que no haberlo. */
  readonly ilegible: boolean;
}

/** Lo que un formulario necesita para no perder lo que se escribe en él. */
export interface AMedias<V> extends LecturaBorrador<V> {
  /** Devuelve si ha quedado a salvo. Nunca lanza. */
  readonly anotar: (contenido: ContenidoBorrador<V>) => Promise<boolean>;
  /** Ya no hace falta: se guardó o se descartó. Nunca lanza. */
  readonly quitar: () => Promise<void>;
  /** Al abrirse y cada vez que cambia si hay algo sin guardar. */
  readonly alTocar?: ((sinGuardar: boolean) => void) | undefined;
}
