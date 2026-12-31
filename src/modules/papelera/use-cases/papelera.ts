// La papelera: lo que se borró en los últimos treinta días.
//
// No es de ningún módulo, porque tiene de todos. Restaurar no vuelve a cifrar
// ni a guardar nada: solo quita la marca de borrado, así que lo que vuelve es
// exactamente lo que había.
import { z } from 'zod';

import { DIAS_DE_PAPELERA, type AlmacenLocal, type RegistroLocal } from '@shared/database/tipos';
import { obtenerVigente } from '@shared/database/lecturaVigente';
import { diaDe } from '@shared/i18n/fechas';
import { abrirContenido, type LlaveDeContenido } from '@shared/services/contenido/abrirContenido';
import {
  esTipoDeContenido,
  TIPO_DEL_DUENO,
  type TipoContenido,
} from '@shared/services/contenido/catalogo';
import {
  describirContenido,
  type Descripcion,
} from '@shared/services/contenido/describirContenido';
import { finanzasBajoLlave } from '@shared/services/contenido/finanzasBajoLlave';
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
 *     Con `soloSuyos`, solo lo que se fue con él: una foto que se quitó antes ya
 *     estaba quitada.
 *   · `no` — no sale, y por qué.
 */
type Trato =
  | { readonly clase: 'si' }
  | {
      readonly clase: 'conHijos';
      readonly hijos: TipoContenido;
      /** Dónde dice de quién es. `null` si va dentro de lo cifrado, y hay que abrirlo. */
      readonly campo: string | null;
      readonly soloSuyos?: true;
    }
  | { readonly clase: 'no'; readonly motivo: string };

const CON_ADJUNTOS = {
  clase: 'conHijos',
  hijos: 'private_media',
  campo: 'owner_id',
  soloSuyos: true,
} as const;

export const TRATO: Readonly<Record<TipoContenido, Trato>> = {
  journal_entries: CON_ADJUNTOS,
  prayers: CON_ADJUNTOS,
  habits: { clase: 'si' },
  goals: { clase: 'si' },
  finance_records: CON_ADJUNTOS,
  memorials: CON_ADJUNTOS,
  spiritual_pulses: { clase: 'si' },
  sermon_notes: CON_ADJUNTOS,
  sermon_actions: { clase: 'si' },
  bible_notes: { clase: 'si' },
  bible_highlights: { clase: 'si' },
  bible_bookmarks: { clase: 'si' },
  ai_conversations: { clase: 'conHijos', hijos: 'ai_messages', campo: 'conversation_id' },
  agenda_items: { clase: 'si' },
  encounters: { clase: 'si' },
  // Con ella vuelve su proceso, y lo que se apuntó de su camino.
  people: { clase: 'conHijos', hijos: 'accompaniment_records', campo: null, soloSuyos: true },
  accompaniment_records: { clase: 'si' },
  teachings: { clase: 'si' },
  user_reading_plans: { clase: 'conHijos', hijos: 'reading_progress', campo: 'user_plan_id' },

  agenda_plans: {
    clase: 'no',
    motivo: 'El horario, las semanas y la foto se cambian, no se borran.',
  },
  ai_messages: { clase: 'no', motivo: 'Vuelve con su conversación.' },
  reading_progress: { clase: 'no', motivo: 'Vuelve con su plan.' },
  prayer_updates: { clase: 'no', motivo: 'No hay dónde borrar uno suelto.' },
  habit_logs: { clase: 'no', motivo: 'Se desmarca un día; volver a marcarlo ya lo recupera.' },
  life_library_items: { clase: 'no', motivo: 'Se rehace sola a partir de lo que resume.' },
  // Uno que se quitó suelto. Si lo que se borró fue lo que lo llevaba, vuelve con ello.
  private_media: { clase: 'si' },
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

/** Aquello a lo que estaba adjunto, si sigue en su sitio. */
async function duenoDe(
  almacen: AlmacenLocal,
  { metadatos }: RegistroLocal,
): Promise<RegistroLocal | null> {
  const { owner_type: origen, owner_id: id } = metadatos;
  if (typeof origen !== 'string' || !Object.hasOwn(TIPO_DEL_DUENO, origen)) return null;
  const tipo = TIPO_DEL_DUENO[origen as keyof typeof TIPO_DEL_DUENO];
  return obtenerVigente(almacen, tipo, String(id));
}

/** Lo que se cambia y no se borra: solo se va con lo que lo lleva, o al empezar de nuevo. */
const NUNCA_SUELTOS: ReadonlySet<string | undefined> = new Set([
  // Con quién se comparte y a quién atender se van con la persona.
  'acompanamiento_vinculo',
  'acompanamiento_atencion',
  'finanzas_ajustes',
]);

/** Los que son varias cosas en un mismo tipo: hay que abrirlos para saber cuál es. */
const SON_VARIAS_COSAS: ReadonlySet<TipoContenido> = new Set([
  'accompaniment_records',
  'finance_records',
]);

/** Si se saca suelto. Lo de un acompañamiento cuya persona está en la papelera, con ella. */
async function saleSuelto(
  dependencias: LlaveDeContenido & Pick<DependenciasPapelera, 'almacen'>,
  registro: RegistroLocal,
  tipo: TipoContenido,
): Promise<boolean> {
  const { queEs, cuelgaDe } = describirContenido(dependencias, { ...registro, tipo });
  if (NUNCA_SUELTOS.has(queEs)) return false;
  return (
    cuelgaDe === null ||
    (await obtenerVigente(dependencias.almacen, cuelgaDe.tipo, cuelgaDe.id)) !== null
  );
}

interface Recuperable {
  readonly registro: RegistroLocal;
  readonly tipo: TipoContenido;
  readonly eliminadoEn: string;
  readonly dueno: RegistroLocal | null;
}

/** Lo que se puede sacar de la papelera. Solo abre lo que no dice por fuera de quién es. */
async function loRecuperable(
  dependencias: LlaveDeContenido & Pick<DependenciasPapelera, 'almacen'>,
): Promise<readonly Recuperable[]> {
  const { almacen } = dependencias;
  const lista: Recuperable[] = [];
  for (const registro of await almacen.listarEliminados()) {
    const { tipoEntidad: tipo, eliminadoEn } = registro;
    if (!esTipoDeContenido(tipo) || TRATO[tipo].clase === 'no') continue;
    // Lo que espera una decisión se decide en su sitio, no aquí.
    if (registro.estado === 'conflicto' || eliminadoEn === null) continue;
    const dueno = tipo === 'private_media' ? await duenoDe(almacen, registro) : null;
    if (tipo === 'private_media' && dueno === null) continue;
    if (SON_VARIAS_COSAS.has(tipo) && !(await saleSuelto(dependencias, registro, tipo))) continue;
    lista.push({ registro, tipo, eliminadoEn, dueno });
  }
  return lista;
}

/** De ellas, o un recibo suyo. */
const esDeFinanzas = (tipo: TipoContenido, dueno: RegistroLocal | null): boolean =>
  tipo === 'finance_records' || dueno?.tipoEntidad === 'finance_records';

/** Cuántas cosas hay. */
export const contarPapelera = async (
  dependencias: LlaveDeContenido & Pick<DependenciasPapelera, 'almacen'>,
): Promise<number> => (await loRecuperable(dependencias)).length;

/** Lo que se puede sacar de la papelera, lo último que se borró primero. */
export async function listarPapelera(
  dependencias: DependenciasPapelera,
  ahora: Date,
): Promise<readonly EnPapelera[]> {
  const lista = await loRecuperable(dependencias);
  const bajoLlave =
    lista.some(({ tipo, dueno }) => esDeFinanzas(tipo, dueno)) &&
    (await finanzasBajoLlave(dependencias));
  return lista.map(({ registro, tipo, eliminadoEn, dueno }) => {
    const contenido = describirContenido(dependencias, { ...registro, tipo });
    return {
      id: registro.id,
      tipo,
      // El nombre de lo que se quitó de una entrada del Arca es cosa del Arca.
      contenido:
        dueno?.metadatos.is_ark_protected === true || (bajoLlave && esDeFinanzas(tipo, dueno))
          ? { ...contenido, protegida: true }
          : contenido,
      diasQueQuedan: diasQueQuedan(eliminadoEn, ahora),
    };
  });
}

const ocupaSuSitio = (tipo: TipoContenido, { metadatos }: RegistroLocal): boolean =>
  // Un plan terminado o abandonado no impide tener otro en marcha.
  tipo !== 'user_reading_plans' || metadatos.status === 'active' || metadatos.status === 'paused';

/** Cuál de los de la aplicación es. `null` si es de los suyos, o si se lee con un grupo. */
function guiaDelPlan(llave: LlaveDeContenido, { id, sobre }: RegistroLocal): number | null {
  const abierto = abrirContenido(llave, { tipo: 'user_reading_plans', id, sobre });
  const { data } = z
    .object({ guia: z.number(), grupo: z.null().optional() })
    .safeParse(abierto.legible ? abierto.contenido : null);
  return data?.guia ?? null;
}

async function yaHayOtroIgual(
  dependencias: LlaveDeContenido & Pick<DependenciasPapelera, 'almacen'>,
  tipo: TipoContenido,
  registro: RegistroLocal,
): Promise<boolean> {
  const campos = NO_SE_REPITE[tipo];
  if (campos === undefined || !ocupaSuSitio(tipo, registro)) return false;
  const { almacen } = dependencias;
  if (tipo === 'user_reading_plans' && (registro.metadatos.plan_id ?? null) === null) {
    // De los hechos a medida se puede tener cuantos se quiera: ninguno es el mismo que otro.
    // De uno de los que trae la aplicación, uno en marcha.
    const cual = guiaDelPlan(dependencias, registro);
    return (
      cual !== null &&
      (await almacen.listar(tipo)).some(
        (otro) => ocupaSuSitio(tipo, otro) && guiaDelPlan(dependencias, otro) === cual,
      )
    );
  }
  // Un capítulo se lee más de una vez: solo sobra la marca del mismo día.
  const esCapituloLeido =
    tipo === 'bible_bookmarks' && (registro.metadatos.verse_number ?? null) === null;
  return (await almacen.listar(tipo)).some(
    (otro) =>
      ocupaSuSitio(tipo, otro) &&
      (!esCapituloLeido || diaDe(otro.creadoEn) === diaDe(registro.creadoEn)) &&
      campos.every(
        (campo) => (otro.metadatos[campo] ?? null) === (registro.metadatos[campo] ?? null),
      ),
  );
}

/**
 * La fecha de cada baja la pone el servidor al recibirla, y llegan una detrás de otra:
 * no son la misma. Si una tardó más, no se pierde: sale suelta en la papelera en cuanto
 * vuelve lo que la llevaba.
 */
const MARGEN_MS = 60_000;

/**
 * Si se borró aquí, está apuntado. Si fue en otro teléfono solo se tienen las fechas, y no
 * bastan para distinguir lo que allí se quitó otro día y subió a la vez.
 */
const seFueronJuntos = (elQueLoLleva: RegistroLocal, loDeDentro: RegistroLocal): boolean =>
  loDeDentro.seFueCon === undefined
    ? cuandoSeFue(loDeDentro) >= cuandoSeFue(elQueLoLleva) - MARGEN_MS
    : loDeDentro.seFueCon === elQueLoLleva.id;

const cuandoSeFue = ({ eliminadoEn }: RegistroLocal): number => Date.parse(eliminadoEn ?? '');

export type ResultadoRestaurar = 'restaurado' | 'yaExiste' | 'yaNoEsta';

export async function restaurar(
  dependencias: DependenciasPapelera,
  { tipo, id }: Pick<EnPapelera, 'tipo' | 'id'>,
): Promise<ResultadoRestaurar> {
  const { motor, almacen } = dependencias;
  const registro = await almacen.obtener(tipo, id);
  if (registro === null || registro.eliminadoEn === null) return 'yaNoEsta';
  if (await yaHayOtroIgual(dependencias, tipo, registro)) return 'yaExiste';

  await motor.registrarRestauracionLocal(tipo, id);

  const trato = TRATO[tipo];
  if (trato.clase === 'conHijos') {
    const { hijos, campo } = trato;
    const esSuyo = (hijo: RegistroLocal): boolean =>
      campo === null
        ? describirContenido(dependencias, { ...hijo, tipo: hijos }).cuelgaDe?.id === id
        : hijo.metadatos[campo] === id;
    for (const hijo of await almacen.listar(hijos, { incluirEliminados: true })) {
      if (hijo.eliminadoEn === null || !esSuyo(hijo)) continue;
      if (trato.soloSuyos !== true || seFueronJuntos(registro, hijo)) {
        await motor.registrarRestauracionLocal(hijos, hijo.id);
      }
    }
  }
  return 'restaurado';
}
