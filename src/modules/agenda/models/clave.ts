// Cómo se nombra desde fuera algo de la agenda.
//
// El identificador solo señala el apunte: se abre para verlo, en su próxima vez. Con el día
// detrás señala el formulario de una de sus veces, que es lo que se queda a medias: cambiar
// la reunión del martes y la del jueves son dos cosas.
import { CLAVE_NUEVO } from '@modules/borradores/models/borrador';

import type { CualApunte } from '../use-cases/gestionAgenda';

const ENTRE = '@';

export const claveDeFormulario = ({ id, dia }: CualApunte): string => `${id}${ENTRE}${dia}`;

/** De qué vez es el formulario, o `null` si lo que se nombra es el apunte. */
export function leerClaveDeFormulario(clave: string): CualApunte | null {
  const donde = clave.indexOf(ENTRE);
  return donde === -1 ? null : { id: clave.slice(0, donde), dia: clave.slice(donde + 1) };
}

const DE_ENCUENTRO = 'encuentro:';

/**
 * Cómo se nombra desde fuera de la agenda lo que se habló con alguien.
 *
 * Detrás va cuál: el identificador del encuentro, para verlo; una vez de una cita —lo mismo
 * que escribe `claveDeFormulario`—, para escribir lo que se habló en ella; o `CLAVE_NUEVO`,
 * para una charla que no estaba apuntada.
 */
export const claveDeEncuentro = (cual: string): string => `${DE_ENCUENTRO}${cual}`;

export const CHARLA_NUEVA = claveDeEncuentro(CLAVE_NUEVO);

/** Cuál es, o `null` si lo que se nombra es un apunte. */
export const leerClaveDeEncuentro = (clave: string): string | null =>
  clave.startsWith(DE_ENCUENTRO) ? clave.slice(DE_ENCUENTRO.length) : null;

const DE_ACUERDO = 'acuerdo:';

/** El formulario de un acuerdo de esa reunión: aparte del de lo que se habló en ella. */
export const claveDeAcuerdo = (cual: string): string => `${DE_ACUERDO}${cual}`;

/** Qué se escribe, y de cuál: una vez de una cita, un encuentro o `CLAVE_NUEVO`. */
export interface QueSeEscribe {
  readonly que: 'charla' | 'notas' | 'acuerdo';
  readonly cual: string;
}

/** Lo que dice la clave de un formulario de `encounters`. */
export function leerQueSeEscribe(clave: string): QueSeEscribe {
  if (clave.startsWith(DE_ACUERDO)) return { que: 'acuerdo', cual: clave.slice(DE_ACUERDO.length) };
  return { que: leerClaveDeFormulario(clave) === null ? 'charla' : 'notas', cual: clave };
}

/** No nombra nada apuntado: es la lista de tareas, vista desde fuera de la agenda. */
export const VER_LAS_TAREAS = 'ver:tareas';

/** Lo que hay para organizar el tiempo. Cada una es una pantalla. */
export const HERRAMIENTAS = [
  'indice',
  'semana',
  'manana',
  'repasar',
  'compromisos',
  'cuandoPuedo',
  'reparto',
  'horario',
] as const;
export type Herramienta = (typeof HERRAMIENTAS)[number];

const DE_ORGANIZAR = 'organizar:';

/** Una de las herramientas, desde fuera de la agenda. Detrás de `/`, de cuándo es. */
export const claveDeOrganizar = (cual: string): string => `${DE_ORGANIZAR}${cual}`;

export interface QueSeOrganiza {
  readonly que: Herramienta;
  /** El lunes de la semana que se prepara, si se dice. */
  readonly cuando: string | null;
}

/** Cuál es, o `null` si lo que se nombra es otra cosa. */
export function leerClaveDeOrganizar(clave: string): QueSeOrganiza | null {
  if (!clave.startsWith(DE_ORGANIZAR)) return null;
  const [cual, cuando = null] = clave.slice(DE_ORGANIZAR.length).split('/');
  const que = HERRAMIENTAS.find((una) => una === cual);
  return { que: que ?? 'indice', cuando };
}

/**
 * Con qué se nombra una herramienta en un aviso del teléfono, que solo lleva identificadores:
 * con palabras se sabría desde fuera de qué avisa, y al tocarlo no se abriría.
 */
export const IDENTIFICADOR_EN_AVISOS = {
  semana: '6f1d0a52-3c5e-4b7a-9d21-0e8a4c6b1f01',
  manana: '6f1d0a52-3c5e-4b7a-9d21-0e8a4c6b1f02',
} as const satisfies Partial<Record<Herramienta, string>>;
export type HerramientaQueAvisa = keyof typeof IDENTIFICADOR_EN_AVISOS;

/** De cuál es ese identificador, o `null` si es de algo apuntado. */
export const herramientaDelAviso = (entidadId: string): HerramientaQueAvisa | null =>
  (['semana', 'manana'] as const).find((una) => IDENTIFICADOR_EN_AVISOS[una] === entidadId) ?? null;

/** Lo que abre un aviso de la agenda: una herramienta, o algo apuntado. */
export function claveDelAviso(entidadId: string): string {
  const herramienta = herramientaDelAviso(entidadId);
  return herramienta === null ? entidadId : claveDeOrganizar(herramienta);
}

/** El borrador de una semana a medio preparar. */
export const claveDeSemana = (lunes: string): string => `semana/${lunes}`;
