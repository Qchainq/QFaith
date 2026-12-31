// Los tipos de contenido que existen y con qué clave se abre cada uno.
//
// Lo usan las funciones que tratan **todo** lo de la persona y no un módulo
// concreto: la copia para llevarse, los cambios por decidir y la papelera. La
// tabla se escribe y no se deduce: deducirla —por prefijo del nombre, por
// ejemplo— haría que un tipo nuevo se quedara fuera de las tres sin que nadie
// lo notara.
import type { DominioCifrado } from '@shared/services/crypto/tipos';

export const DOMINIO_POR_TIPO = {
  journal_entries: 'diario',
  prayers: 'oracion',
  prayer_updates: 'oracion',
  habits: 'habito',
  habit_logs: 'habito',
  bible_notes: 'notaBiblica',
  bible_highlights: 'notaBiblica',
  bible_bookmarks: 'notaBiblica',
  life_library_items: 'bibliotecaVida',
  memorials: 'memorial',
  ai_conversations: 'ia',
  ai_messages: 'ia',
  sermon_notes: 'notaSermon',
  sermon_actions: 'notaSermon',
  spiritual_pulses: 'pulso',
  user_reading_plans: 'planes',
  reading_progress: 'planes',
  private_media: 'medios',
  agenda_items: 'agenda',
  // Son de la agenda y se abren con su clave (migración 0031).
  encounters: 'agenda',
  people: 'agenda',
  teachings: 'agenda',
  // Con qué horas cuenta, y las semanas que prepara (migración 0046).
  agenda_plans: 'agenda',
  // El proceso de una persona, y lo de quien es acompañado (migración 0047).
  accompaniment_records: 'agenda',
  // Con clave propia: con la de otro módulo, rotar una obligaría a rotar las dos (migración 0048).
  finance_records: 'finanzas',
  // Una meta es de la familia de los hábitos, y se abre con su clave (migración 0041).
  goals: 'habito',
} as const satisfies Readonly<Record<string, DominioCifrado>>;

export type TipoContenido = keyof typeof DOMINIO_POR_TIPO;

export const TIPOS_DE_CONTENIDO = Object.keys(DOMINIO_POR_TIPO) as readonly TipoContenido[];

export const esTipoDeContenido = (tipo: string): tipo is TipoContenido =>
  Object.hasOwn(DOMINIO_POR_TIPO, tipo);

/** Qué es aquello a lo que se adjunta un archivo, según su `owner_type`. */
export const TIPO_DEL_DUENO = {
  journal: 'journal_entries',
  prayer: 'prayers',
  memorial: 'memorials',
  sermon_note: 'sermon_notes',
  // Lo que se adjunta es el recibo de un movimiento.
  finance: 'finance_records',
} as const satisfies Readonly<Record<string, TipoContenido>>;
