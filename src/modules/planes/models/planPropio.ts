// Un plan de lectura hecho a la medida de quien lo lee: qué quiere leer, en cuánto tiempo y
// qué días.
//
// No está en ningún catálogo. Va entero dentro del sobre de la inscripción
// (`user_reading_plans`), porque qué lee alguien y por dónde va dice mucho de él. Por fuera
// se presenta como los demás: un `Plan` con sus `DiaPlan`, numerados desde el 1
// (`planDesdeLecturas.ts`), y así la lista, el camino y el día son los mismos.
//
// **Las lecturas van escritas, no se recalculan.** Si mañana cambia la manera de repartir, a
// nadie se le mueve el plan que ya lleva.
import { z } from 'zod';

import { esDia } from '@shared/i18n/calendario';

// ── Una lectura ──────────────────────────────────────────────────────────

/**
 * Lo que toca un día, en corto: `GEN 1-3|MAT 1`.
 *
 * Capítulos enteros, con el código del libro que usa toda la aplicación (`GEN`, `1SA`). Cada
 * trozo es de un solo libro. Se abre con `trozosDe` y `capitulosDe` (`lectura.ts`).
 *
 * Es también lo que admite la base de datos en una lectura en grupo: si cambia aquí, cambia
 * allí.
 */
export const FORMA_DE_UNA_LECTURA =
  /^[1-3A-Z]{3} \d{1,3}(-\d{1,3})?(\|[1-3A-Z]{3} \d{1,3}(-\d{1,3})?)*$/;

/** Cabe la Biblia entera, de libro en libro. */
export const LARGO_DE_UNA_LECTURA = 1000;

/** Tantas como capítulos tiene la Biblia: ninguna puede llevar menos de uno. */
export const MAXIMO_DE_LECTURAS = 1189;

export const LARGO_DEL_NOMBRE = 80;

const esquemaLectura = z.string().max(LARGO_DE_UNA_LECTURA).regex(FORMA_DE_UNA_LECTURA);

// ── Qué se lee, y en qué orden ───────────────────────────────────────────

/** Las tarjetas de «¿Qué quieres leer?». */
export const QUE_LEER = [
  'biblia',
  'nuevo',
  'antiguo',
  'evangelios',
  'salmosYProverbios',
  'libros',
] as const;
export type QueLeer = (typeof QUE_LEER)[number];

/** Qué se eligió. Para volver a proponer lo mismo, y para el dibujo. */
export interface Eleccion {
  readonly tipo: QueLeer;
  /** Siempre escritos, también en «toda la Biblia». En el orden de la Biblia. */
  readonly libros: readonly string[];
}

/**
 *   · `seguido`: como viene en la Biblia.
 *   · `antiguoYNuevo`: un poco de cada testamento.
 *   · `conSalmos`: lo mismo, y aparte los Salmos y los Proverbios.
 */
export const ORDENES = ['seguido', 'antiguoYNuevo', 'conSalmos'] as const;
export type Orden = (typeof ORDENES)[number];

// ── Qué días ─────────────────────────────────────────────────────────────

/** De 1, lunes, a 7, domingo (ISO 8601), como en los hábitos y la agenda. */
export const TODOS_LOS_DIAS: readonly number[] = [1, 2, 3, 4, 5, 6, 7];

const esquemaDia = z.string().refine(esDia);
const esquemaHora = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
/** Ordenados y sin repetir: dos teléfonos que eligen lo mismo escriben lo mismo. */
const esquemaDias = z
  .array(z.number().int().min(1).max(7))
  .min(1)
  .transform((dias) => [...new Set(dias)].sort((a, b) => a - b));

// ── La lectura en grupo ──────────────────────────────────────────────────

/** Unos días en los que el grupo no lee, los dos incluidos. */
export interface Descanso {
  readonly desde: string;
  readonly hasta: string;
}

/**
 * De qué lectura en grupo es este plan, y con qué calendario.
 *
 * Es una copia de lo que dice el servidor, para saber sin red qué lee hoy el grupo. Los días y
 * el comienzo del grupo son los suyos: los de `PlanPropio` son los de la persona, que puede
 * ir a su ritmo.
 */
export interface DelGrupo {
  /** El de `group_readings`. */
  readonly id: string;
  readonly empieza: string;
  readonly dias: readonly number[];
  readonly descansos: readonly Descanso[];
  /** Si las demás personas ven lo que se va leyendo. */
  readonly comparto: boolean;
  /**
   * Se ha elegido leer a otro ritmo que el grupo: no se vuelve a preguntar. Solo es de quien
   * lleva el plan, y el servidor no lo sabe.
   */
  readonly aMiRitmo?: boolean | undefined;
}

export const esquemaDelGrupo = z.object({
  id: z.string().min(1),
  empieza: esquemaDia,
  dias: esquemaDias,
  descansos: z.array(z.object({ desde: esquemaDia, hasta: esquemaDia })).default([]),
  comparto: z.boolean().default(false),
  aMiRitmo: z.boolean().optional(),
});

// ── El plan ──────────────────────────────────────────────────────────────

/** Lo que va dentro del sobre de la inscripción de un plan a medida. */
export interface PlanPropio extends LoQueSeAnota {
  /** De 1 a 80 letras. */
  readonly nombre: string;
  readonly que: Eleccion;
  /** Una por lectura: `GEN 1-3|MAT 1`. La primera es la 1. */
  readonly lecturas: readonly string[];
  readonly orden: Orden;
  /** Qué días se lee. Nunca vacío. */
  readonly dias: readonly number[];
  /**
   * `AAAA-MM-DD`. Solo cuenta mientras no ha llegado: después, el plan va por donde se lee.
   * Cuándo se empezó de verdad lo dice `Inscripcion.empezadoEn`.
   */
  readonly empieza: string;
  /** `HH:MM`, o `null` si no se quiere. */
  readonly aviso: string | null;
  /**
   * `null` si es de una sola persona. Va con `null` y no sin nada: al corregirlo, lo que solo
   * falta se toma por algo que esta versión no conoce, y vuelve (`conservar.ts`).
   */
  readonly grupo: DelGrupo | null;
  /**
   * La lectura en grupo de la que se salió con este plan, o `null`. Quien vuelve a ella sigue con
   * el mismo; y como haberse salido es de la persona, y no una copia de lo que dice el servidor,
   * otro teléfono que aún no lo sepa no lo deshace.
   */
  readonly dejeDe: string | null;
  /** La primera vez que se leyó este plan, si esta es otra vuelta. */
  readonly vueltaDe: string | null;
  /**
   * El número del plan de la casa que se sigue, si es uno de ellos. Lo que se lee, las preguntas y
   * lo demás lo pone la aplicación (`contenido/`), en el idioma de cada momento; `lecturas` lleva
   * sus capítulos, para una versión que todavía no lo conozca.
   */
  readonly guia?: number | null | undefined;
}

/** Lo que la aplicación apunta en un plan según se avanza, sea de donde sea. */
export interface LoQueSeAnota {
  /** El del Memorial en que se guardó haberlo terminado, para no guardarlo dos veces. */
  readonly recuerdo?: string | null | undefined;
  /** Las semanas cuyo objetivo se cumplió, desde la 1. De las demás no se dice nada. */
  readonly objetivos?: readonly number[] | undefined;
}

/**
 * El plan, si es de los que se reparten en días a la medida de quien lo lee. `null` si viene
 * escrito: del catálogo, o de la casa. En esos cada día es el que es: no se va a otro ritmo.
 */
export const aMedida = ({ propio }: { readonly propio: PlanPropio | null }): PlanPropio | null =>
  (propio?.guia ?? null) === null ? propio : null;

const esquemaEleccion = z.object({
  // Una tarjeta que esta versión no conoce no deja sin abrir el plan: son unos libros.
  tipo: z.enum(QUE_LEER).catch('libros'),
  libros: z.array(z.string()),
});

/**
 * Un nombre sin espacios alrededor y que cabe en las 80 letras.
 *
 * Se corta entre letras enteras: un emoji ocupa dos sitios, y por la mitad sale un cuadrado.
 */
export function nombreQueCabe(nombre: string): string {
  let cabe = '';
  for (const letra of nombre.trim()) {
    if (cabe.length + letra.length > LARGO_DEL_NOMBRE) break;
    cabe += letra;
  }
  return cabe.trimEnd();
}

const esquemaObjetivos = z.array(z.number().int().min(1)).optional().catch(undefined);

/** Cómo se lee lo que hay en el sobre. Lo que no entienda se conserva al guardar. */
export const esquemaPlanPropio = z.object({
  // Lo que mide se mira al escribirlo: si mañana cupiera más, no se deja de abrir aquí.
  nombre: z.string().min(1),
  que: esquemaEleccion,
  lecturas: z.array(esquemaLectura).min(1).max(MAXIMO_DE_LECTURAS),
  orden: z.enum(ORDENES).catch('seguido'),
  dias: esquemaDias,
  empieza: esquemaDia,
  aviso: esquemaHora.nullable().default(null),
  grupo: esquemaDelGrupo.nullable().default(null),
  dejeDe: z.string().nullable().default(null),
  vueltaDe: z.string().nullable().default(null),
  guia: z.number().int().positive().nullable().optional().catch(undefined),
  recuerdo: z.string().nullable().optional(),
  objetivos: esquemaObjetivos,
});

/**
 * Lo que se le puede poner a cualquier plan, también a uno del catálogo: a qué hora avisa y
 * qué días se lee.
 */
export interface AjustesDePlan {
  readonly aviso: string | null;
  readonly dias: readonly number[];
}

export const SIN_AJUSTES: AjustesDePlan = { aviso: null, dias: TODOS_LOS_DIAS };

/** El sobre de uno del catálogo. `{}` es que no se le ha puesto nada. */
export const esquemaAjustesDePlan = z.object({
  aviso: esquemaHora.nullable().default(null),
  dias: esquemaDias.default([...TODOS_LOS_DIAS]),
  recuerdo: z.string().nullable().optional(),
  objetivos: esquemaObjetivos,
});
