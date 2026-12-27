// La papelera: lo que se borró en los últimos treinta días.
//
// No es de ningún módulo, porque tiene de todos. Restaurar no vuelve a cifrar
// ni a guardar nada: solo quita la marca de borrado, así que lo que vuelve es
// exactamente lo que había.
import { DIAS_DE_PAPELERA, type AlmacenLocal, type RegistroLocal } from '@shared/database/tipos';
import type { LlaveDeContenido } from '@shared/services/contenido/abrirContenido';
import { esTipoDeContenido, type TipoContenido } from '@shared/services/contenido/catalogo';
import {
  describirContenido,
  type Descripcion,
} from '@shared/services/contenido/describirContenido';
import type { MotorSincronizacion } from '@shared/services/sync/motorSincronizacion';

export interface DependenciasPapelera extends LlaveDeContenido {
  readonly motor: MotorSincronizacion;
  readonly almacen: AlmacenLocal;
}

/**
 * Qué se hace con cada tipo.
 *
 *   · `si` — sale en la lista y se restaura solo.
 *   · `conHijos` — al borrarlo se borró también lo que tenía dentro, y vuelve
 *     con él. Restaurar una conversación vacía no sería restaurarla.
 *   · `no` — no sale, y por qué.
 */
type Trato =
  | { readonly clase: 'si' }
  | { readonly clase: 'conHijos'; readonly hijos: TipoContenido; readonly campo: string }
  | { readonly clase: 'no'; readonly motivo: string };

export const TRATO: Readonly<Record<TipoContenido, Trato>> = {
  journal_entries: { clase: 'si' },
  prayers: { clase: 'si' },
  habits: { clase: 'si' },
  memorials: { clase: 'si' },
  spiritual_pulses: { clase: 'si' },
  sermon_notes: { clase: 'si' },
  sermon_actions: { clase: 'si' },
  bible_notes: { clase: 'si' },
  bible_highlights: { clase: 'si' },
  bible_bookmarks: { clase: 'si' },
  ai_conversations: { clase: 'conHijos', hijos: 'ai_messages', campo: 'conversation_id' },
  user_reading_plans: { clase: 'conHijos', hijos: 'reading_progress', campo: 'user_plan_id' },

  ai_messages: { clase: 'no', motivo: 'Vuelve con su conversación.' },
  reading_progress: { clase: 'no', motivo: 'Vuelve con su plan.' },
  prayer_updates: { clase: 'no', motivo: 'No hay dónde borrar uno suelto.' },
  habit_logs: { clase: 'no', motivo: 'Se desmarca un día; volver a marcarlo ya lo recupera.' },
  life_library_items: { clase: 'no', motivo: 'Se rehace sola a partir de lo que resume.' },
  private_media: { clase: 'no', motivo: 'Todavía no hay pantalla de adjuntos.' },
};

/**
 * Los datos que no se pueden repetir en dos registros vigentes a la vez.
 *
 * Si se volvió a crear después de borrarlo, el servidor rechazaría el
 * restaurado. Y no hay nada que recuperar: ya está.
 */
const NO_SE_REPITE: Partial<Readonly<Record<TipoContenido, readonly string[]>>> = {
  bible_highlights: [
    'translation_id',
    'book_code',
    'chapter_number',
    'verse_start',
    'verse_end',
    'highlight_style',
  ],
  bible_bookmarks: ['translation_id', 'book_code', 'chapter_number', 'verse_number'],
  user_reading_plans: ['plan_id'],
};

export interface EnPapelera {
  readonly id: string;
  readonly tipo: TipoContenido;
  readonly contenido: Descripcion;
  readonly diasQueQuedan: number;
}

/** Nunca negativo: puede llevar más si este dispositivo ha estado sin conexión. */
export function diasQueQuedan(eliminadoEn: string, ahora: Date): number {
  const pasados = (ahora.getTime() - new Date(eliminadoEn).getTime()) / 86_400_000;
  return Math.min(DIAS_DE_PAPELERA, Math.max(0, Math.ceil(DIAS_DE_PAPELERA - pasados)));
}

/** Lo que se puede sacar de la papelera, lo último que se borró primero. */
export async function listarPapelera(
  dependencias: DependenciasPapelera,
  ahora: Date,
): Promise<readonly EnPapelera[]> {
  const lista: EnPapelera[] = [];
  for (const registro of await dependencias.almacen.listarEliminados()) {
    const tipo = registro.tipoEntidad;
    if (!esTipoDeContenido(tipo) || TRATO[tipo].clase === 'no') continue;
    // Lo que espera una decisión se decide en su sitio, no aquí.
    if (registro.estado === 'conflicto' || registro.eliminadoEn === null) continue;
    lista.push({
      id: registro.id,
      tipo,
      contenido: describirContenido(dependencias, { ...registro, tipo }),
      diasQueQuedan: diasQueQuedan(registro.eliminadoEn, ahora),
    });
  }
  return lista;
}

const ocupaSuSitio = (tipo: TipoContenido, { metadatos }: RegistroLocal): boolean =>
  // Un plan terminado o abandonado no impide tener otro en marcha.
  tipo !== 'user_reading_plans' || metadatos.status === 'active' || metadatos.status === 'paused';

async function yaHayOtroIgual(
  almacen: AlmacenLocal,
  tipo: TipoContenido,
  registro: RegistroLocal,
): Promise<boolean> {
  const campos = NO_SE_REPITE[tipo];
  if (campos === undefined || !ocupaSuSitio(tipo, registro)) return false;
  return (await almacen.listar(tipo)).some(
    (otro) =>
      ocupaSuSitio(tipo, otro) &&
      campos.every(
        (campo) => (otro.metadatos[campo] ?? null) === (registro.metadatos[campo] ?? null),
      ),
  );
}

export type ResultadoRestaurar = 'restaurado' | 'yaExiste' | 'yaNoEsta';

export async function restaurar(
  { motor, almacen }: DependenciasPapelera,
  { tipo, id }: Pick<EnPapelera, 'tipo' | 'id'>,
): Promise<ResultadoRestaurar> {
  const registro = await almacen.obtener(tipo, id);
  if (registro === null || registro.eliminadoEn === null) return 'yaNoEsta';
  if (await yaHayOtroIgual(almacen, tipo, registro)) return 'yaExiste';

  await motor.registrarRestauracionLocal(tipo, id);

  const trato = TRATO[tipo];
  if (trato.clase === 'conHijos') {
    for (const hijo of await almacen.listar(trato.hijos, { incluirEliminados: true })) {
      if (hijo.eliminadoEn !== null && hijo.metadatos[trato.campo] === id) {
        await motor.registrarRestauracionLocal(trato.hijos, hijo.id);
      }
    }
  }
  return 'restaurado';
}
