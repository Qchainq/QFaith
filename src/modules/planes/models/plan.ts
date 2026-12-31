// Modelo de los planes de lectura.
//
// El módulo está partido en dos mitades que conviene no mezclar:
//
//   · **El plan** es catálogo. Lo escribe QFaith o una iglesia, no es de
//     nadie, no se cifra y no se sincroniza. El que alguien se hace a medida
//     (`planPropio.ts`) sí es suyo: va cifrado dentro de su seguimiento.
//
//   · **El seguimiento** es de la persona. Por dónde va, qué días completó y
//     qué escribió al reflexionar. Se cifra y viaja por el motor.
//
// La regla que gobierna todo lo demás está en `trasLeer`: **un plan avanza
// cuando alguien lo lee, nunca cuando pasa el tiempo.** Si empiezas un plan de
// treinta días y lo dejas el tercero, un mes después sigues en el tercero.
// El plan te espera. Contar días de calendario convertiría un acompañamiento
// en una deuda, y eso es exactamente lo que el invariante 12 prohíbe.
import { z } from 'zod';

import type { Referencia } from '@shared/services/contenido/referencia';

import { PRACTICAS, type DiaGuiado, type FichaGuiada, type Practica } from './guia';
import type { AjustesDePlan, LoQueSeAnota, PlanPropio } from './planPropio';

/** Quién escribió el plan. */
export const AUTORES_PLAN = ['qfaith', 'church', 'user'] as const;
export type AutorPlan = (typeof AUTORES_PLAN)[number];

/**
 * Estados de una inscripción.
 *
 * `abandonado` no es un fracaso y el vocabulario lo dice: es una decisión
 * legítima, y volver a empezar el mismo plan más tarde está permitido.
 */
export const ESTADOS_INSCRIPCION = ['active', 'paused', 'completed', 'abandoned'] as const;
export type EstadoInscripcion = (typeof ESTADOS_INSCRIPCION)[number];

/** Una referencia bíblica de un día del plan, como viene en el catálogo. */
export interface ReferenciaPlan {
  /** Su código internacional, `PSA`. El nombre lo pone el idioma. */
  readonly libro: string;
  readonly capitulo: number;
  readonly versiculoInicial?: number;
  readonly versiculoFinal?: number;
}

/** La misma, como la entiende el resto de la aplicación. */
export const comoReferencia = ({
  libro,
  capitulo,
  versiculoInicial,
  versiculoFinal,
}: ReferenciaPlan): Referencia => ({
  libro,
  capitulo,
  versiculoInicio: versiculoInicial ?? null,
  versiculoFin: versiculoFinal ?? null,
});

/** Ficha de catálogo. Contenido público. */
export interface Plan {
  readonly id: string;
  readonly autor: AutorPlan;
  readonly titulo: string;
  readonly descripcion: string;
  readonly idioma: string;
  readonly dias: number;
  readonly esDePago: boolean;
  /** Si es guiado: de qué nivel, cuánto lleva cada día y qué se busca cada semana. */
  readonly guia?: FichaGuiada;
}

/** Los días que caben a la vez en el dibujo del camino. */
export const SITIOS_DEL_CAMINO = 7;

/**
 * Qué días se ven en el camino, y en cuál de sus siete sitios.
 *
 * Un plan corto los reparte: el último es siempre el final. De uno largo se ven los de
 * alrededor de por donde se va, con el de antes delante.
 */
export function diasDelCamino(
  total: number,
  vaPor: number,
): readonly { readonly numero: number; readonly sitio: number }[] {
  const ultimo = SITIOS_DEL_CAMINO - 1;
  if (total <= SITIOS_DEL_CAMINO) {
    return Array.from({ length: Math.max(0, total) }, (_, i) => ({
      numero: i + 1,
      sitio: total === 1 ? ultimo : Math.round((i * ultimo) / (total - 1)),
    }));
  }
  const desde = Math.min(Math.max(1, vaPor - 1), total - ultimo);
  return Array.from({ length: SITIOS_DEL_CAMINO }, (_, sitio) => ({
    numero: desde + sitio,
    sitio,
  }));
}

/** Un día del plan. Contenido público. */
export interface DiaPlan {
  readonly id: string;
  readonly planId: string;
  readonly numero: number;
  readonly titulo: string;
  readonly contenido: string;
  readonly referencias: readonly ReferenciaPlan[];
  readonly preguntas: readonly string[];
  /**
   * `GEN 1-3|MAT 1`, si es de un plan a medida: con ella se dice «Génesis 1–3» en vez de
   * nombrar cada capítulo. Ver `lectura.ts`.
   */
  readonly lectura?: string;
  /** Si es de un plan guiado: la oración, la acción y lo esencial de ese día. */
  readonly guia?: DiaGuiado;
}

/** El recorrido de una persona por un plan. */
export interface Inscripcion extends AjustesDePlan, LoQueSeAnota {
  readonly id: string;
  /**
   * El del catálogo. En uno a medida, el de la propia inscripción: su plan es solo suyo, y
   * así se busca igual que los demás.
   */
  readonly planId: string;
  /**
   * Lo que tienen en común todas las vueltas al mismo plan. En el catálogo es el plan; en uno
   * de la casa, su número, venga de donde venga; en uno a medida, la primera vez que se leyó.
   */
  readonly recorrido: string;
  readonly esPropio: boolean;
  /**
   * `null` si es del catálogo, o si aquí no se puede abrir. También lo tiene uno de la casa: si
   * es de los que se reparten lo dice `aMedida`.
   */
  readonly propio: PlanPropio | null;
  /** Lo que lleva dentro no se puede abrir en este teléfono. Ni está vacío ni se sustituye. */
  readonly ilegible: boolean;
  readonly diaActual: number;
  readonly estado: EstadoInscripcion;
  readonly empezadoEn: string;
  readonly completadoEn: string | null;
}

/** Qué se puede hacer con una vuelta que ya no está en marcha. */
export interface TrasPararla {
  /** Hay otra vuelta del mismo plan más reciente: esta solo se relee. */
  readonly reemplazada: boolean;
  readonly sePuedeRepetir: boolean;
}

/**
 * Lo que cabe hacer con cada vuelta a un plan.
 *
 * Se repite desde la última, se terminara o se dejara. De una que se dejó sin leer nada no
 * hay nada que volver a empezar: basta con retomarla.
 *
 * @param vueltas Todas, de cualquier plan, de la más reciente a la más antigua.
 */
export function trasPararla(
  inscripcion: Inscripcion,
  vueltas: readonly Inscripcion[],
  { diasLeidos: leidos, quedanDias }: { readonly diasLeidos: number; readonly quedanDias: boolean },
): TrasPararla {
  const { estado, diaActual, recorrido } = inscripcion;
  const ultima = vueltas.find((una) => una.recorrido === recorrido)?.id === inscripcion.id;
  return {
    reemplazada: estado === 'abandoned' && !ultima,
    sePuedeRepetir:
      ultima &&
      quedanDias &&
      (estado === 'completed' || (estado === 'abandoned' && (leidos > 0 || diaActual > 1))),
  };
}

/** Un día concreto para una persona. */
export interface DiaCompletado {
  readonly inscripcionId: string;
  readonly numero: number;
  readonly completadoEn: string | null;
  readonly reflexion: string;
  /**
   * Los pasajes que ya se han leído, cada uno por su clave (`claveDePasaje`): `GEN 1`. A medio
   * leer dicen por dónde se va; en uno leído de un plan a medida, qué se leyó de verdad,
   * aunque después se haya repartido de otra manera.
   */
  readonly hechos: readonly string[];
  /** Lo que se dijo al grupo al marcarla, de una lista cerrada. `null` si nada. */
  readonly animo: string | null;
  /** Qué pasó con la acción de ese día, en uno guiado. `null` si no se ha dicho nada. */
  readonly practica?: Practica | null;
  /** Hay algo escrito que aquí no se puede abrir. No es lo mismo que vacío. */
  readonly ilegible: boolean;
}

/** Con qué se marca un pasaje como leído: `GEN 1`, o `MAT 6:25-34` si no es el capítulo entero. */
export function claveDePasaje(pasaje: ReferenciaPlan): string {
  const { libro, capitulo, versiculoInicial: inicio, versiculoFinal: fin } = pasaje;
  if (inicio === undefined) return `${libro} ${capitulo}`;
  return `${libro} ${capitulo}:${inicio}${fin === undefined || fin === inicio ? '' : `-${fin}`}`;
}

/** Lo que va dentro del sobre de un día. */
export const esquemaContenidoProgreso = z.object({
  reflexion: z.string().default(''),
  hechos: z.array(z.string()).default([]),
  animo: z.string().nullable().default(null),
  practica: z.enum(PRACTICAS).nullable().catch(null).default(null),
});

export type ContenidoProgreso = z.infer<typeof esquemaContenidoProgreso>;

/** Lo que hay en el formulario de un día. */
export const esquemaFormularioDia = z.object({
  /** En uno guiado, lo que no contesta a ninguna pregunta. */
  reflexion: z.string(),
  /** En uno guiado, lo que se contesta a cada una, en su orden. */
  respuestas: z.array(z.string()).optional(),
});

export type FormularioDia = z.infer<typeof esquemaFormularioDia>;

/** Con qué clave se guarda lo que se escribe de un día mientras no se guarda. */
export const claveDeDia = (inscripcionId: string, numero: number): string =>
  `${inscripcionId}:${numero}`;

export function diaDeClave(clave: string): {
  readonly inscripcionId: string;
  readonly numero: number;
} {
  const [inscripcionId = '', numero = ''] = clave.split(':');
  return { inscripcionId, numero: Number(numero) };
}

export const esAutorPlan = (valor: unknown): valor is AutorPlan =>
  typeof valor === 'string' && (AUTORES_PLAN as readonly string[]).includes(valor);

export const esEstadoInscripcion = (valor: unknown): valor is EstadoInscripcion =>
  typeof valor === 'string' && (ESTADOS_INSCRIPCION as readonly string[]).includes(valor);

/** Estados en los que una inscripción ocupa el sitio del plan. */
const VIVOS: readonly EstadoInscripcion[] = ['active', 'paused'];

export const estaViva = ({ estado }: Inscripcion): boolean => VIVOS.includes(estado);

/** Cuántos días quedan ya atrás. */
export const diasAtras = ({ estado, diaActual }: Inscripcion, totalDias: number): number =>
  estado === 'completed' ? totalDias : diaActual - 1;

/** A dónde va el plan después de leer un día. */
export interface TrasLeer {
  readonly diaActual: number;
  /** No queda ninguno por delante. */
  readonly termina: boolean;
}

/**
 * A qué día pasa la inscripción tras completar uno.
 *
 * Cuatro cosas que hace y una que no:
 *
 *   · Avanza solo si se completó el día en el que se estaba. Marcar otro —porque alguien
 *     vuelve a leerlo, o se adelanta— no empuja el plan.
 *   · Los que ya se leyeron más adelante se saltan: quien se fue con el grupo y después vuelve
 *     a los que se dejó no tiene que marcar otra vez los de en medio.
 *   · Pero si el que se acaba de leer ya estaba leído, es que se ha vuelto a él para leerlo de
 *     nuevo desde ahí, y entonces va al de al lado.
 *   · No pasa del último día: ahí el plan está terminado, no en el día 31 de 30.
 *   · **No mira el calendario en ningún caso.** Es lo que hace que dejar un plan y volver
 *     semanas después no cueste nada.
 */
export function trasLeer(parametros: {
  readonly diaActual: number;
  readonly diaCompletado: number;
  readonly totalDias: number;
  /** Los que ya estaban leídos antes de este. */
  readonly leidos?: ReadonlySet<number>;
}): TrasLeer {
  const { diaActual, diaCompletado, totalDias, leidos = new Set<number>() } = parametros;
  if (diaCompletado !== diaActual) return { diaActual, termina: false };
  let siguiente = diaActual + 1;
  if (!leidos.has(diaCompletado)) while (leidos.has(siguiente)) siguiente += 1;
  return { diaActual: Math.min(siguiente, totalDias), termina: siguiente > totalDias };
}

/**
 * Las que quedan por delante, empezando por la que toca, tal como las va a ir dando `trasLeer`.
 *
 * Las de antes no están: si se saltó alguna, sigue ahí para quien quiera volver, y nadie se la
 * cuenta.
 */
export function porLeer(parametros: {
  readonly diaActual: number;
  readonly totalDias: number;
  readonly leidos: ReadonlySet<number>;
}): readonly number[] {
  const { diaActual, totalDias, leidos } = parametros;
  const releyendo = leidos.has(diaActual);
  return Array.from(
    { length: Math.max(0, totalDias - diaActual + 1) },
    (_, i) => diaActual + i,
  ).filter((numero) => releyendo || !leidos.has(numero));
}

/**
 * Cuántos días de este plan ha leído la persona.
 *
 * Es un recuento, no un porcentaje de cumplimiento ni una racha: dice cuánto
 * ha recorrido, nunca cuánto ha fallado. La diferencia no es de redacción —un
 * porcentaje invita a compararse con el ideal, y un recuento no.
 */
export const diasLeidos = (dias: readonly DiaCompletado[]): number =>
  dias.filter((dia) => dia.completadoEn !== null).length;

/**
 * Texto de posición, siempre en positivo. Devuelve claves de i18n.
 *
 * `totalDias` es `null` mientras no se tiene el catálogo: se dice por dónde se
 * va y se calla de cuántos.
 */
export function posicionEnPlan(inscripcion: Inscripcion, totalDias: number | null) {
  if (inscripcion.estado === 'completed') {
    return { clave: 'planes.posicion.completado' as const, valores: {} };
  }
  return posicionDelDia(inscripcion.diaActual, totalDias);
}

/** Lo mismo de un día cualquiera, para el que se está mirando. */
export const posicionDelDia = (dia: number, totalDias: number | null) =>
  // Más allá del total si el plan se acortó: «día 6 de 5» no dice nada.
  totalDias === null || dia > totalDias
    ? { clave: 'planes.posicion.sinTotal' as const, valores: { dia } }
    : { clave: 'planes.posicion.enCurso' as const, valores: { dia, total: totalDias } };
