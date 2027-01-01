// Lo que se apunta en la agenda: una cita o una tarea.
//
// **Va cifrado entero, también el día y la hora.** Un calendario sin títulos sigue
// contando la vida de alguien: a qué horas se reúne, cada cuánto, qué noches no está en
// casa. Lo único suelto es cuándo se marcó una tarea (migración 0030).
//
// Las horas son las del sitio donde esté la persona. «A las cinco» se queda a las cinco
// también después de un viaje, que es lo que se espera de lo que uno se apunta.
import { z } from 'zod';

import type { ConMarca } from '@shared/database/tipos';
import { moverDia } from '@shared/i18n/calendario';

import {
  esquemaAntelacion,
  esquemaDia,
  esquemaHora,
  esquemaRepeticion,
  LO_DE_ORGANIZAR,
} from '@shared/services/contenido/agenda';

import { diasEntre, proximaVez, type Serie } from './repeticion';

export const CLASES = ['cita', 'tarea'] as const;
export type Clase = (typeof CLASES)[number];

export const LARGO_DEL_TITULO = 200;
export const LARGO_DEL_LUGAR = 200;
export const LARGO_DE_LAS_NOTAS = 10_000;
export const LARGO_DE_UN_NOMBRE = 120;
/** No se sube: un teléfono sin actualizar se quedaría sin ninguna. */
export const MAXIMO_DE_PERSONAS = 50;

/**
 * Cuántas mudanzas se recuerdan. Lo que se escribió sin saber de ellas llega con la siguiente
 * sincronización: las viejas ya no le sirven a nadie.
 */
export const MUDANZAS_QUE_SE_RECUERDAN = 20;

/** En qué cita y en qué día estaba una de sus veces, y en qué día está ahora. */
const esquemaMudanza = z.object({
  de: z.string().max(64),
  dia: esquemaDia,
  a: esquemaDia,
  /** Se cambió «esta y las que vienen»: desde ese día, lo de aquella serie es de esta. */
  siguen: z.literal(true).optional().catch(undefined),
});
export type Mudanza = z.infer<typeof esquemaMudanza>;

/**
 * Lo que viaja cifrado.
 *
 * `catch` en lo que no es imprescindible: si algo no se entiende, se pierde eso y no la
 * cita entera.
 */
export const esquemaContenidoApunte = z.object({
  clase: z.enum(CLASES),
  titulo: z.string().min(1).max(LARGO_DEL_TITULO),
  /** El de la primera vez. Una tarea puede no tenerlo; una cita, no. */
  fecha: esquemaDia.nullable(),
  /** `HH:MM`, o `null` si es todo el día. */
  hora: esquemaHora.nullable(),
  /** Solo si acaba otro día: un retiro, una vigilia. */
  fechaFin: esquemaDia.nullable().catch(null),
  horaFin: esquemaHora.nullable().catch(null),
  lugar: z.string().max(LARGO_DEL_LUGAR).catch(''),
  personas: z.array(z.string().max(LARGO_DE_UN_NOMBRE)).max(MAXIMO_DE_PERSONAS).catch([]),
  notas: z.string().max(LARGO_DE_LAS_NOTAS).catch(''),
  /** Cuántos minutos antes se avisa, o `null` si no. */
  aviso: esquemaAntelacion.nullable().catch(null),
  repeticion: esquemaRepeticion.nullable().catch(null),
  saltadas: z.array(esquemaDia).catch([]),
  /** De una tarea que se repite, los días que se ha hecho. */
  hechas: z.array(esquemaDia).catch([]),
  /** De qué encuentro salió, si es un acuerdo. Vacío si no salió de ninguno. */
  acuerdoDe: z.string().max(64).catch(''),
  /** De una tarea, a quién se le encargó. Vacío si es de quien la apunta. */
  encargadaA: z.string().max(LARGO_DE_UN_NOMBRE).catch(''),
  ...LO_DE_ORGANIZAR,
  /**
   * De una tarea que es la acción de un día de un plan, de cuál (`claveDeDia`). Al hacerla, el
   * plan lo sabe; de quien ya no lo tiene, es una tarea como las demás.
   */
  accionDe: z.string().max(64).optional().catch(undefined),
  /** De qué serie se separó, al cambiar una vez o las que venían. Es la misma reunión. */
  sigueA: z.string().max(64).optional().catch(undefined),
  /**
   * De dónde vienen las veces que se han movido. Otro teléfono que aún no lo sabe, o algo que
   * se dejó a medias, las sigue nombrando por donde estaban.
   */
  vieneDe: z.array(esquemaMudanza).nullable().optional().catch(undefined),
});
export type ContenidoApunte = z.infer<typeof esquemaContenidoApunte>;

export interface Apunte extends ContenidoApunte {
  readonly id: string;
  /** De una tarea que no se repite. */
  readonly completadaEn: string | null;
  readonly creadoEn: string;
  readonly actualizadoEn: string;
}

const LO_DE_ORGANIZARSE = Object.keys(LO_DE_ORGANIZAR) as readonly (keyof typeof LO_DE_ORGANIZAR)[];
/** De qué es, cuánto corre, cuánto lleva: casi nada de lo que se apunta lo dice. */
export type LoDeOrganizar = Pick<ContenidoApunte, keyof typeof LO_DE_ORGANIZAR>;

export const SIN_ORGANIZAR: LoDeOrganizar = {
  ambito: null,
  prioridad: null,
  bloque: null,
  traslado: null,
  lleva: null,
  esperaA: [],
  preparaA: '',
};

/** Lo que diga el primero que lo diga. Quien no lo nombra no lo está quitando. */
export function loDeOrganizar(
  ...deQuienes: readonly (Partial<LoDeOrganizar> | null | undefined)[]
): LoDeOrganizar {
  const dicho = LO_DE_ORGANIZARSE.map((campo) => [
    campo,
    deQuienes.find((uno) => uno?.[campo] !== undefined)?.[campo] ?? SIN_ORGANIZAR[campo],
  ]);
  return Object.fromEntries(dicho) as LoDeOrganizar;
}

/**
 * Lo que se guarda. Las excepciones no se escriben: las ponen las acciones. Y de lo de
 * organizarse, lo que no se nombre se queda como estaba.
 */
export interface BorradorApunte
  extends
    Omit<ContenidoApunte, 'saltadas' | 'hechas' | keyof LoDeOrganizar>,
    Partial<LoDeOrganizar>,
    ConMarca {
  readonly id?: string;
}

/** Una vez concreta de algo que quizá se repite. */
export interface Ocasion {
  readonly apunte: Apunte;
  /** El día en que empieza esta vez. */
  readonly dia: string;
}

export const seRepite = ({ repeticion }: Pick<Apunte, 'repeticion'>): boolean =>
  repeticion !== null;

/**
 * Las mudanzas de una cita, como están ahora.
 *
 * La que no se repite está en su día, aunque la moviera un teléfono que no anota esto. Y el día
 * en que la encontró ese teléfono también quedó libre.
 */
export function mudanzasDe({
  id,
  fecha,
  repeticion,
  vieneDe,
}: Pick<Apunte, 'id' | 'fecha' | 'repeticion' | 'vieneDe'>): readonly Mudanza[] {
  const suyas = vieneDe ?? [];
  if (repeticion !== null || fecha === null) return suyas;
  const sinAnotar = [...new Set(suyas.map(({ a }) => a))].filter((dia) => dia !== fecha);
  return [...suyas, ...sinAnotar.map((dia) => ({ de: id, dia }))].map((una) => ({
    ...una,
    a: fecha,
  }));
}

/** Cuántos días más dura, después del primero. */
export const diasDeMas = ({ fecha, fechaFin }: Pick<Apunte, 'fecha' | 'fechaFin'>): number =>
  fecha === null || fechaFin === null ? 0 : Math.max(0, diasEntre(fecha, fechaFin));

/** El día en que acaba esta vez. Sin día, tampoco acaba ninguno. */
export const acabaEl = ({ apunte, dia }: Ocasion): string =>
  dia === '' ? '' : moverDia(dia, diasDeMas(apunte));

/** ¿Está hecha? De una cita no se dice nunca. */
export const estaHecha = ({
  apunte,
  dia,
}: {
  readonly apunte: Pick<Apunte, 'clase' | 'repeticion' | 'completadaEn'> & {
    readonly hechas: readonly string[];
  };
  readonly dia: string;
}): boolean =>
  apunte.clase === 'tarea' &&
  (seRepite(apunte) ? apunte.hechas.includes(dia) : apunte.completadaEn !== null);

export const serieDe = ({
  fecha,
  repeticion,
  saltadas,
}: Pick<Apunte, 'fecha' | 'repeticion'> & Pick<Serie, 'saltadas'>): Serie => ({
  fecha,
  repeticion,
  saltadas,
});

/** De una tarea que se repite, la próxima vez que queda por hacer, o `null` si no hay más. */
export const proximaPorHacer = (
  tarea: Parameters<typeof serieDe>[0] & Pick<Apunte, 'hechas'>,
  hoy: string,
): string | null =>
  proximaVez({ ...serieDe(tarea), saltadas: [...tarea.saltadas, ...tarea.hechas] }, hoy);
