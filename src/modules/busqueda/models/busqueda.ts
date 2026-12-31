// Modelo de la búsqueda global (Documento 10).
//
// Lo privado se busca en el teléfono, sobre un índice que solo existe en memoria: se hace
// al abrir la búsqueda y se olvida al cerrarla. Guardarlo sería tener otra copia de todo
// lo escrito, y habría que protegerla igual que la primera.
import type { Tema } from '@modules/biblioteca-vida/models/biblioteca';
import type { Pendiente } from '@modules/borradores/models/borrador';
import type { Modulo } from '@modules/inicio/models/modulos';
import type { TipoContenido } from '@shared/services/contenido/catalogo';
import type { Referencia } from '@shared/services/contenido/referencia';

/** En este orden se enseñan. */
export const GRUPOS = [
  'agenda',
  'personas',
  'predicaciones',
  'diario',
  'oracion',
  'habitos',
  'metas',
  'finanzas',
  'memorial',
  'notas',
  'sermones',
  'planes',
] as const;
export type Grupo = (typeof GRUPOS)[number];

/** Dónde se busca. En `notas` va también el texto de la Biblia. */
export type Filtro = Grupo | null;

/**
 * Dónde sale cada cosa. `null` si no se busca.
 *
 * Todos los tipos están: el que falte no compila, y así uno nuevo no se queda fuera sin
 * que nadie lo decida.
 */
export const GRUPO_POR_TIPO: Readonly<Record<TipoContenido, Grupo | null>> = {
  agenda_items: 'agenda',
  encounters: 'agenda',
  people: 'personas',
  // Lo que se apunta de su camino. Las notas protegidas no: ver `indice.ts`.
  accompaniment_records: 'personas',
  teachings: 'predicaciones',
  journal_entries: 'diario',
  prayers: 'oracion',
  prayer_updates: 'oracion',
  // El Documento 10 no lo nombra, y quien lo escribió lo busca igual.
  habits: 'habitos',
  goals: 'metas',
  // Lo que se le puso a un gasto, a una cuenta o a una deuda. Los ajustes y el presupuesto, no.
  finance_records: 'finanzas',
  memorials: 'memorial',
  bible_notes: 'notas',
  bible_highlights: 'notas',
  sermon_notes: 'sermones',
  sermon_actions: 'sermones',
  reading_progress: 'planes',
  // Es un resumen de lo de arriba. Lo que aporta, los temas, ya se busca en ello.
  life_library_items: null,
  // No lleva nada escrito.
  bible_bookmarks: null,
  // Tampoco: son horas y días. Lo que se apuntó al prepararla se encuentra en la agenda.
  agenda_plans: null,
  // Los planes que se siguen se encuentran con los publicados, los hechos a medida también:
  // ver `publicado.ts`.
  user_reading_plans: null,
  // El Documento 10 no los nombra.
  habit_logs: null,
  ai_conversations: null,
  ai_messages: null,
  spiritual_pulses: null,
  private_media: null,
};

/** Qué se abre al tocar un resultado. */
export type Destino =
  | {
      readonly a: 'registro';
      readonly tipo: Exclude<Pendiente['tipo'], 'spiritual_pulses'>;
      readonly clave: string;
    }
  | {
      readonly a: 'pasaje';
      readonly traduccionId: string;
      readonly libro: string;
      readonly capitulo: number;
      readonly versiculo: number | null;
    }
  /** Un libro de la Biblia, para elegir en él el capítulo. */
  | { readonly a: 'libro'; readonly traduccionId: string; readonly libro: string }
  /** Una parte de la aplicación: porque se busca por su nombre, o por algo que no se abre suelto. */
  | { readonly a: 'modulo'; readonly modulo: Modulo };

/** Algo que se puede encontrar. */
export interface Documento {
  readonly id: string;
  readonly grupo: Grupo;
  /** Clave de i18n de lo que es, para lo que no tiene título. */
  readonly clase: string;
  /** Vacío si no tiene. */
  readonly titulo: string;
  readonly referencia: Referencia | null;
  /** Lo que se escribió en un día de un plan: de cuál y qué día. */
  readonly delPlan: { readonly inscripcionId: string; readonly numero: number } | null;
  /** De aquí sale el trozo que se enseña. */
  readonly textos: readonly string[];
  readonly temas: readonly Tema[];
  /** Una fecha o un instante. Lo más reciente va antes. */
  readonly fecha: string | null;
  /** El título y los textos, preparados para comparar. */
  readonly palabras: string;
  readonly destino: Destino;
}
