// Lo que toca a quien organiza la iglesia: qué puede hacer con su encargo, y lo que se escribe
// en cada formulario.
//
// Quién puede qué lo decide el servidor (migración 0039, tabla en el Documento 8). Aquí solo se
// esconde lo que no le toca a alguien, para no ofrecerle un botón que va a decirle que no.
import { z } from 'zod';

import {
  CLAVE_INTERNA,
  CLAVE_NUEVO,
  type TipoConBorrador,
} from '@modules/borradores/models/borrador';
import {
  CLASES_DE_GRUPO,
  type ClaseDeGrupo,
  type Encargo,
  type PersonaDeIglesia,
} from '@shared/services/supabase/repositorioOrganizarIglesia';

import { esLiderazgo } from './iglesia';

// ── Quién puede qué ──────────────────────────────────────────────────────

/** Quien mira: su encargo, y cuáles de los grupos lleva. */
export interface QuienOrganiza {
  readonly usuarioId: string;
  readonly encargo: Encargo;
  readonly llevaGrupos: readonly string[];
}

/** Aceptar a quien pide entrar, los grupos, los eventos y los sermones. */
export const organizaTodo = ({ encargo }: QuienOrganiza): boolean => esLiderazgo(encargo);

export const tieneAlgoQueOrganizar = (quien: QuienOrganiza): boolean =>
  organizaTodo(quien) || quien.llevaGrupos.length > 0;

const esDeLosDeArriba = (encargo: Encargo): boolean =>
  encargo === 'administrator' || encargo === 'pastor';

export const cambiaLosDatos = ({ encargo }: QuienOrganiza): boolean => esDeLosDeArriba(encargo);

export const puedeCerrarLaIglesia = ({ encargo }: QuienOrganiza): boolean =>
  encargo === 'administrator';

/** Su descripción, cuándo se reúne, y quién está en él. */
export const llevaElGrupo = (quien: QuienOrganiza, grupoId: string): boolean =>
  organizaTodo(quien) || quien.llevaGrupos.includes(grupoId);

export type EncargoQueSeDa = Exclude<Encargo, 'visitor'>;

/** De más a menos. `member` es no tener ninguno. */
const LOS_QUE_SE_DAN: readonly EncargoQueSeDa[] = [
  'administrator',
  'pastor',
  'leader',
  'mentor',
  'member',
];
const LOS_QUE_DA_UN_PASTOR: readonly EncargoQueSeDa[] = ['leader', 'mentor', 'member'];

/** Vacío si a esa persona no se le puede cambiar. */
export function encargosQuePuedeDar(
  quien: QuienOrganiza,
  { usuarioId, encargo }: Pick<PersonaDeIglesia, 'usuarioId' | 'encargo'>,
): readonly EncargoQueSeDa[] {
  if (quien.encargo === 'administrator') return LOS_QUE_SE_DAN;
  const leToca = usuarioId === quien.usuarioId || !esDeLosDeArriba(encargo);
  return quien.encargo === 'pastor' && leToca ? LOS_QUE_DA_UN_PASTOR : [];
}

/** Irse uno mismo es otra cosa, y está en el menú de la iglesia. */
export function puedeSacar(
  quien: QuienOrganiza,
  { usuarioId, encargo }: Pick<PersonaDeIglesia, 'usuarioId' | 'encargo'>,
): boolean {
  if (usuarioId === quien.usuarioId) return false;
  if (quien.encargo === 'administrator') return encargo !== 'administrator';
  return quien.encargo === 'pastor' && !esDeLosDeArriba(encargo);
}

// ── Lo que se deja a medias ──────────────────────────────────────────────

/**
 * Lo de la iglesia no tiene un tipo propio en este teléfono: vive en el servidor. Lo que se
 * deja a medias va con lo de la agenda, cifrado con su clave.
 */
export const BORRADORES_DE_IGLESIA: TipoConBorrador = 'agenda_items';

/**
 * De la iglesia, de un grupo, de un evento o de un sermón. Con `id`, lo que se corrige; sin
 * él, uno nuevo. Es interna: se recupera al volver a abrir su formulario, y no sale en Inicio.
 */
export const claveDeBorrador = (
  de: 'iglesia' | 'grupo' | 'evento' | 'sermon',
  id: string | null,
  iglesiaId = '',
): string => `${CLAVE_INTERNA}iglesia:${de}:${id ?? `${CLAVE_NUEVO}:${iglesiaId}`}`;

// ── Lo que se escribe ────────────────────────────────────────────────────

// Son también la forma de lo que se deja a medias: lo que no valga todavía se guarda igual.

export const esquemaFormularioIglesiaNueva = z.object({
  nombre: z.string(),
  ciudad: z.string(),
  miNombre: z.string(),
  /**
   * El último código con el que se ha intentado. Si se creó y se perdió la respuesta, repetirlo
   * con el mismo contesta esa, y con otro haría una segunda.
   */
  codigo: z.string(),
});
export type FormularioIglesiaNueva = z.infer<typeof esquemaFormularioIglesiaNueva>;

export const esquemaFormularioDatos = z.object({
  nombre: z.string(),
  ciudad: z.string(),
  descripcion: z.string(),
  direccion: z.string(),
  correo: z.string(),
  web: z.string(),
  zona: z.string(),
});
export type FormularioDatos = z.infer<typeof esquemaFormularioDatos>;

export const esquemaFormularioGrupo = z.object({
  /** Con el que se guardará. Repetir la petición con el mismo no crea otro. */
  id: z.string(),
  nombre: z.string(),
  clase: z.enum(CLASES_DE_GRUPO),
  quienLoLleva: z.string().nullable(),
  /** De 1, lunes, a 7, domingo. */
  dias: z.array(z.number()),
  hora: z.string(),
  lugar: z.string(),
  descripcion: z.string(),
});
export type FormularioGrupo = z.infer<typeof esquemaFormularioGrupo>;

export const esquemaFormularioEvento = z.object({
  id: z.string(),
  titulo: z.string(),
  /** `AAAA-MM-DD` y `HH:MM`, donde esté el teléfono. Vacío si no se ha puesto. */
  fecha: z.string(),
  hora: z.string(),
  /** El último día, si dura más de uno. */
  fechaFin: z.string(),
  horaFin: z.string(),
  lugar: z.string(),
  descripcion: z.string(),
  /** `null` si es de toda la iglesia. */
  grupoId: z.string().nullable(),
  hayQueApuntarse: z.boolean(),
  /** `null` si caben los que vengan. */
  plazas: z.number().nullable(),
  /** Cuántas veces, una por semana. */
  semanas: z.number(),
});
export type FormularioEvento = z.infer<typeof esquemaFormularioEvento>;

export type { ClaseDeGrupo, Encargo };
