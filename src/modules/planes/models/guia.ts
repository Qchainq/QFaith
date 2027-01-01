// Un plan guiado: el que escribe Agenda de Líder, con su lectura, su reflexión, su oración y su
// acción de cada día.
//
// Va dentro de la aplicación (`contenido/`), y no en el servidor. Funciona sin red desde el
// primer momento, y así nadie fuera del teléfono sabe cuál sigue cada quien: que alguien lea
// «Cuando alguien falta» o «Volver a empezar» dice mucho de lo que está viviendo.
import type { ReferenciaPlan } from './plan';

export const NIVELES = ['principiante', 'intermedio', 'profundo'] as const;
export type Nivel = (typeof NIVELES)[number];

/** Lo que se tarda en un día, contando leer, pensar, escribir y orar. */
export const MINUTOS = [5, 10, 15, 30] as const;
export type MinutosDeUnDia = (typeof MINUTOS)[number];

/** En el orden en que se enseñan. */
export const COLECCIONES = [
  'transformacion',
  'primeros',
  'etapas',
  'familia',
  'lideres',
  'ministerio',
  'dificiles',
  'biblia',
  'fechas',
] as const;
export type Coleccion = (typeof COLECCIONES)[number];

/** Para quién se ha escrito. `todos` va con cualquiera. */
export const PARA_QUIEN = [
  'todos',
  'nuevos',
  'jovenes',
  'adultos',
  'mayores',
  'matrimonio',
  'padres',
  'familia',
  'lideres',
] as const;
export type ParaQuien = (typeof PARA_QUIEN)[number];

/**
 * Con quién pide hacerse, si es con alguien de casa. Los de padres no: hay quien cría sin nadie al
 * lado, y ofrecerle hacerlo con su pareja le dolería.
 */
export const entreQuienes = (para: readonly ParaQuien[]): 'matrimonio' | 'familia' | null =>
  para.includes('matrimonio') ? 'matrimonio' : para.includes('familia') ? 'familia' : null;

/** A dónde lleva la acción de un día, si es algo que se hace aquí dentro. */
export const SITIOS_DE_LA_ACCION = [
  'oracion',
  'diario',
  'agenda',
  'habitos',
  'personas',
  'finanzas',
  'memorial',
  'biblia',
  'predicaciones',
] as const;
export type SitioDeLaAccion = (typeof SITIOS_DE_LA_ACCION)[number];

/**
 * Un día que puede tocar algo grave: no querer vivir, un duelo, miedo en casa. Lleva siempre a la
 * vista «Hablar con alguien ahora».
 *
 *   · `ayuda`: nada más.
 *   · `reserva`: además, de su acción no queda rastro. Ni se apunta en la agenda, ni se pregunta
 *     otro día cómo fue, ni se nombra al repasar la semana: quien la necesita quizá no es la única
 *     persona que mira ese teléfono.
 */
export const CUIDADOS_DEL_DIA = ['ayuda', 'reserva'] as const;
export type CuidadoDelDia = (typeof CUIDADOS_DEL_DIA)[number];

/** Siete días de lectura, con lo que se busca en ellos. No son siete días de calendario. */
export interface SemanaDelPlanGuiado {
  readonly titulo: string;
  readonly objetivo: string;
}

/** Lo que se sabe de un plan guiado antes de abrirlo. */
export interface FichaGuiada {
  readonly numero: number;
  readonly coleccion: Coleccion;
  readonly nivel: Nivel;
  readonly minutos: MinutosDeUnDia;
  readonly para: readonly ParaQuien[];
  /** Los que vienen bien detrás de este, por su número. El primero, el que más. */
  readonly luego: readonly number[];
  readonly semanas: readonly SemanaDelPlanGuiado[];
}

/** Lo que tiene un día guiado además de la lectura, el texto y las preguntas. */
export interface DiaGuiado {
  /** Se mira la semana: lo que se escribió y lo que se hizo. */
  readonly esRepaso: boolean;
  /** Lo de hoy en unos pocos versículos, para el día en que no hay más tiempo. */
  readonly corto: ReferenciaPlan;
  /** Para quien quiera seguir leyendo. */
  readonly hondo: readonly ReferenciaPlan[];
  readonly oracion: string;
  readonly accion: string;
  readonly abre: SitioDeLaAccion | null;
  readonly cuidado: CuidadoDelDia | null;
  /**
   * Las preguntas en los demás idiomas. Lo que se contestó en español se sigue sabiendo de qué
   * pregunta es al pasar la aplicación al inglés.
   */
  readonly preguntasEnOtrosIdiomas: readonly (readonly string[])[];
}

// ── Las semanas ──────────────────────────────────────────────────────────

export const DIAS_DE_UNA_SEMANA = 7;

/** Los días sueltos del final se quedan con la última: una semana de un día no es una semana. */
export const cuantasSemanas = (dias: number, deCuantos = DIAS_DE_UNA_SEMANA): number =>
  Math.max(1, Math.round(dias / deCuantos));

/** En qué semana del plan cae ese día, desde la 1. */
export const semanaDelDia = (
  numero: number,
  dias: number,
  deCuantos = DIAS_DE_UNA_SEMANA,
): number => Math.min(Math.max(1, Math.ceil(numero / deCuantos)), cuantasSemanas(dias, deCuantos));

/** El primer día y el último de esa semana. */
export function diasDeLaSemana(
  semana: number,
  dias: number,
  deCuantos = DIAS_DE_UNA_SEMANA,
): { readonly desde: number; readonly hasta: number } {
  return {
    desde: (semana - 1) * deCuantos + 1,
    hasta: semana === cuantasSemanas(dias, deCuantos) ? dias : semana * deCuantos,
  };
}

// ── Lo que se tarda en lo esencial ───────────────────────────────────────

/** Leer ocho versículos, orar y ver qué se hace hoy. */
export const MINUTOS_DE_LO_ESENCIAL = 3;

// ── Lo que se hace ───────────────────────────────────────────────────────

/**
 * Qué pasó con la acción de un día. `null` si no se ha dicho nada, y no hace falta decirlo.
 *
 *   · `propuesta`: «Me lo propongo». La próxima vez se pregunta cómo fue.
 *   · `hecha`: la hizo.
 *   · `paso`: esta vez no. Se deja de preguntar, y no se vuelve a hablar de ello.
 */
export const PRACTICAS = ['propuesta', 'hecha', 'paso'] as const;
export type Practica = (typeof PRACTICAS)[number];
