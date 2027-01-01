// Un plan a medida, con la forma de los del catálogo.
//
// Así la lista, el camino, la tarjeta y el día son los mismos para los dos, y a quien lee le
// da igual de dónde salió. Se construye cada vez desde lo que hay en la inscripción: no se
// guarda en ningún otro sitio, y no puede quedarse atrás.
import type { TFunction } from 'i18next';

import { guiaDe, planDeLaCasa } from '../contenido/planesDeLaCasa';
import { capituloDeClave, capitulosDe, textoDeLectura } from '../models/lectura';
import type { DiaPlan, Inscripcion, Plan } from '../models/plan';
import type { PlanPropio } from '../models/planPropio';
import { planDelGrupo } from './guiaDelGrupo';
import { nombreDeLoElegido } from './proponerPlan';

export interface PlanConDias {
  readonly plan: Plan;
  readonly dias: readonly DiaPlan[];
}

/**
 * Tres que valen para cualquier pasaje. No dan una respuesta ni la insinúan: abren la
 * conversación y la dejan ahí (invariante 11).
 */
const PREGUNTAS = ['dios', 'ti', 'recordar'] as const;

export const preguntasDeSiempre = (t: TFunction): readonly string[] =>
  PREGUNTAS.map((cual) => t(`planes.preguntasDeSiempre.${cual}`));

/**
 * `null` si no es a medida, o si aquí no se puede abrir. Uno de la casa que esta versión todavía
 * no conozca se enseña así: con lo que se lee cada día.
 */
export function planDesdeLecturas(
  t: TFunction,
  idioma: string,
  { planId, propio }: Pick<Inscripcion, 'planId' | 'propio'>,
): PlanConDias | null {
  if (propio === null) return null;
  const preguntas = preguntasDeSiempre(t);
  return {
    plan: {
      id: planId,
      autor: 'user',
      titulo: propio.nombre,
      // Por ella también se encuentra al buscar.
      descripcion: nombreDeLoElegido(t, idioma, propio.que),
      idioma,
      dias: propio.lecturas.length,
      esDePago: false,
    },
    dias: propio.lecturas.map((lectura, i) => ({
      id: `${planId}-${i + 1}`,
      planId,
      numero: i + 1,
      titulo: textoDeLectura(t, lectura),
      contenido: '',
      referencias: capitulosDe(lectura).map(capituloDeClave),
      preguntas,
      lectura,
    })),
  };
}

/**
 * Los ya construidos. Uno de la Biblia entera son mil títulos, y se pide desde varias
 * pantallas y tras cada cambio; lo que se lee es lo mismo mientras no se toque el plan.
 */
const hechos = new WeakMap<PlanPropio, { readonly de: string; readonly plan: PlanConDias }>();

function elDe(t: TFunction, idioma: string, inscripcion: Inscripcion): PlanConDias | null {
  const { propio, planId } = inscripcion;
  if (propio === null) return null;
  const de = `${idioma} ${planId}`;
  const guardado = hechos.get(propio);
  if (guardado?.de === de) return guardado.plan;
  const plan = planDesdeLecturas(t, idioma, inscripcion);
  if (plan !== null) hechos.set(propio, { de, plan });
  return plan;
}

/**
 * El de la casa que se sigue. El de un grupo trae el número que dijo quien lo propuso: si no son
 * los mismos días, se lee lo que dice su lista.
 */
function elGuiado(idioma: string, inscripcion: Inscripcion): PlanConDias | null {
  const guia = guiaDe(inscripcion);
  if (guia === null) return null;
  const { planId, propio } = inscripcion;
  // También al salirse de él: el número sigue siendo el que se le dio.
  return (propio?.grupo ?? propio?.dejeDe ?? null) === null
    ? planDeLaCasa(guia, idioma, planId)
    : planDelGrupo({ guia, lecturas: propio?.lecturas ?? [] }, idioma, planId);
}

/**
 * Los planes que hay en el teléfono, los bajados, los de la casa y los hechos a medida, por
 * `Inscripcion.planId`.
 *
 * Quien los pide no distingue unos de otros. De uno a medida que no se puede abrir no hay
 * nada que enseñar, y no está. Los de la casa van siempre en el idioma de ahora, también los que
 * se empezaron cuando venían del servidor.
 */
export function conLosPropios(
  t: TFunction,
  idioma: string,
  bajados: ReadonlyMap<string, PlanConDias>,
  inscripciones: readonly Inscripcion[],
): ReadonlyMap<string, PlanConDias> {
  const todos = new Map(bajados);
  for (const inscripcion of inscripciones) {
    const hecho = elGuiado(idioma, inscripcion) ?? elDe(t, idioma, inscripcion);
    if (hecho !== null) todos.set(inscripcion.planId, hecho);
  }
  return todos;
}
