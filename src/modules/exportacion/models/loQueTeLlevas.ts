// Qué va en la copia, contado como lo cuenta quien la pide y no por tablas.
import type { TipoContenido } from '@shared/services/contenido/catalogo';

/** En el orden en que se enseñan. */
export const GRUPOS = [
  'agenda',
  'reuniones',
  'personas',
  'acompanamiento',
  'predicaciones',
  'diario',
  'oracion',
  'habitos',
  'metas',
  'finanzas',
  'memorial',
  'biblia',
  'sermones',
  'planes',
  'pulso',
  'ia',
  'archivos',
] as const;
export type Grupo = (typeof GRUPOS)[number];

/**
 * Dónde se cuenta cada tipo.
 *
 * `null` si va dentro de otro que ya se cuenta: los días de un hábito van con su hábito.
 * También van en la copia. Está escrito y no se deduce para que uno nuevo no se quede sin
 * nombrar: lo que no se nombra, quien se la lleva cree que no va.
 */
const GRUPO_DE: Readonly<Record<TipoContenido, Grupo | null>> = {
  agenda_items: 'agenda',
  // El horario y las semanas preparadas van con ella. Y la foto, con el perfil.
  agenda_plans: null,
  encounters: 'reuniones',
  people: 'personas',
  accompaniment_records: 'acompanamiento',
  teachings: 'predicaciones',
  journal_entries: 'diario',
  prayers: 'oracion',
  prayer_updates: null,
  habits: 'habitos',
  habit_logs: null,
  goals: 'metas',
  finance_records: 'finanzas',
  memorials: 'memorial',
  bible_notes: 'biblia',
  bible_highlights: 'biblia',
  bible_bookmarks: 'biblia',
  sermon_notes: 'sermones',
  sermon_actions: 'sermones',
  user_reading_plans: 'planes',
  reading_progress: null,
  spiritual_pulses: 'pulso',
  ai_conversations: 'ia',
  ai_messages: null,
  private_media: 'archivos',
  // Se rehace sola a partir de lo que resume.
  life_library_items: null,
};

export interface LoQueVa {
  readonly grupo: Grupo;
  readonly cuantos: number;
}

/** Solo lo que tiene algo: una lista de ceros no informa, agobia. */
export function agrupar(porTipo: Readonly<Record<string, number>>): readonly LoQueVa[] {
  const cuantos = new Map<Grupo, number>();
  for (const [tipo, grupo] of Object.entries(GRUPO_DE)) {
    if (grupo !== null) cuantos.set(grupo, (cuantos.get(grupo) ?? 0) + (porTipo[tipo] ?? 0));
  }
  return GRUPOS.map((grupo) => ({ grupo, cuantos: cuantos.get(grupo) ?? 0 })).filter(
    (uno) => uno.cuantos > 0,
  );
}
