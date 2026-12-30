// Modelo de los planes de lectura.
//
// El módulo está partido en dos mitades que conviene no mezclar:
//
//   · **El plan** es catálogo. Lo escribe QFaith o una iglesia, no es de
//     nadie, no se cifra y no se sincroniza.
//
//   · **El seguimiento** es de la persona. Por dónde va, qué días completó y
//     qué escribió al reflexionar. Se cifra y viaja por el motor.
//
// La regla que gobierna todo lo demás está en `siguienteDia`: **un plan avanza
// cuando alguien lo lee, nunca cuando pasa el tiempo.** Si empiezas un plan de
// treinta días y lo dejas el tercero, un mes después sigues en el tercero.
// El plan te espera. Contar días de calendario convertiría un acompañamiento
// en una deuda, y eso es exactamente lo que el invariante 12 prohíbe.
import { z } from 'zod';

import type { Referencia } from '@shared/services/contenido/referencia';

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
}

/** El recorrido de una persona por un plan. */
export interface Inscripcion {
  readonly id: string;
  readonly planId: string;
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
 * @param vueltas Todas las del plan, de la más reciente a la más antigua.
 */
export function trasPararla(
  inscripcion: Inscripcion,
  vueltas: readonly Inscripcion[],
  { diasLeidos: leidos, quedanDias }: { readonly diasLeidos: number; readonly quedanDias: boolean },
): TrasPararla {
  const ultima = vueltas.find(({ planId }) => planId === inscripcion.planId)?.id === inscripcion.id;
  const { estado, diaActual } = inscripcion;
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
  /** Hay algo escrito que aquí no se puede abrir. No es lo mismo que vacío. */
  readonly ilegible: boolean;
}

/** Lo único cifrado del módulo. */
export const esquemaContenidoProgreso = z.object({
  reflexion: z.string().default(''),
});

/** Lo que hay en el formulario de un día. */
export const esquemaFormularioDia = z.object({ reflexion: z.string() });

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

/**
 * A qué día pasa la inscripción tras completar uno.
 *
 * Tres cosas que hace y una que no:
 *
 *   · Avanza solo si se completó el día en el que se estaba. Marcar un día
 *     anterior —porque alguien vuelve a leerlo o rellena un hueco— no empuja
 *     el plan hacia delante.
 *   · No pasa del último día: ahí el plan está terminado, no en el día 31 de
 *     30.
 *   · **No mira el calendario en ningún caso.** Es lo que hace que dejar un
 *     plan y volver semanas después no cueste nada.
 */
export function siguienteDia(parametros: {
  readonly diaActual: number;
  readonly diaCompletado: number;
  readonly totalDias: number;
}): number {
  if (parametros.diaCompletado !== parametros.diaActual) return parametros.diaActual;
  return Math.min(parametros.diaActual + 1, parametros.totalDias);
}

/** ¿Completar este día termina el plan? */
export const terminaElPlan = (parametros: {
  readonly diaCompletado: number;
  readonly totalDias: number;
}): boolean => parametros.diaCompletado >= parametros.totalDias;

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
