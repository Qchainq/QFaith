// El icono y el color de cada cosa que se guarda, los mismos que lleva su módulo.
import type { NombreIcono } from '@shared/components/Icono';
import type { TipoContenido } from '@shared/services/contenido/catalogo';
import type { NombreTinte } from '@shared/theme/tokens';

export interface Aspecto {
  readonly icono: NombreIcono;
  readonly tinte: NombreTinte;
}

export const ASPECTO_DE_CONTENIDO: Readonly<Record<TipoContenido, Aspecto>> = {
  agenda_items: { icono: 'calendario', tinte: 'azul' },
  agenda_plans: { icono: 'planes', tinte: 'azul' },
  encounters: { icono: 'reunion', tinte: 'azul' },
  people: { icono: 'persona', tinte: 'arcilla' },
  accompaniment_records: { icono: 'persona', tinte: 'arcilla' },
  teachings: { icono: 'predicacion', tinte: 'azul' },
  journal_entries: { icono: 'diario', tinte: 'azul' },
  prayers: { icono: 'oracion', tinte: 'arcilla' },
  prayer_updates: { icono: 'oracion', tinte: 'arcilla' },
  habits: { icono: 'habitos', tinte: 'oliva' },
  habit_logs: { icono: 'habitos', tinte: 'oliva' },
  goals: { icono: 'metas', tinte: 'oliva' },
  finance_records: { icono: 'finanzas', tinte: 'oliva' },
  memorials: { icono: 'memorial', tinte: 'dorado' },
  life_library_items: { icono: 'biblioteca', tinte: 'dorado' },
  bible_notes: { icono: 'lectura', tinte: 'azul' },
  bible_highlights: { icono: 'subrayar', tinte: 'azul' },
  bible_bookmarks: { icono: 'guardado', tinte: 'azul' },
  sermon_notes: { icono: 'sermones', tinte: 'azul' },
  sermon_actions: { icono: 'accion', tinte: 'oliva' },
  user_reading_plans: { icono: 'planes', tinte: 'oliva' },
  reading_progress: { icono: 'planes', tinte: 'oliva' },
  spiritual_pulses: { icono: 'pulso', tinte: 'dorado' },
  ai_conversations: { icono: 'ia', tinte: 'azul' },
  ai_messages: { icono: 'ia', tinte: 'azul' },
  private_media: { icono: 'adjuntar', tinte: 'neutro' },
};
