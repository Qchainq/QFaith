// Lo que pone la aplicación en una lectura en grupo: cómo se llama cada día en un plan guiado, y
// qué se busca cada semana.
//
// Del plan, el servidor solo sabe el número. Cada quien lo lee en su idioma, y quien tenga una
// versión que todavía no lo conozca lee con el grupo los mismos capítulos.
import type { TFunction } from 'i18next';

import type {
  FichaDeLectura,
  ObjetivoDelGrupo,
} from '@shared/services/supabase/repositorioLecturaEnGrupo';

import {
  IDIOMAS_DE_LOS_PLANES,
  planDeLaCasa,
  type PlanDeLaCasaConDias,
} from '../contenido/planesDeLaCasa';
import { cuantasSemanas, DIAS_DE_UNA_SEMANA, semanaDelDia } from '../models/guia';
import { minutosDeLectura, textoDeLectura, tiempoEnFrase } from '../models/lectura';
import type { LecturasDelGrupo } from '../models/loDelGrupo';
import type { Plan } from '../models/plan';
import { nombreQueCabe } from '../models/planPropio';

/** Lo que hace falta de una ficha, o de un plan que viene de ella, para decir qué se lee. */
export type LoQueSeLee = Pick<FichaDeLectura, 'lecturas' | 'guia'>;

/**
 * El plan guiado que lee el grupo. `null` si se lee por capítulos, o si esta versión no lo conoce.
 *
 * El número viene de otra persona: si no son los mismos días, no es ese plan, y vale lo que dice
 * la lista de lecturas.
 *
 * @param planId El de la inscripción, si es el plan de quien lo sigue.
 */
export function planDelGrupo(
  { guia, lecturas }: LoQueSeLee,
  idioma: string,
  planId?: string,
): PlanDeLaCasaConDias | null {
  const plan = guia === null ? null : planDeLaCasa(guia, idioma, planId);
  return plan !== null && plan.dias.length === lecturas.length ? plan : null;
}

// ── Cómo se llama ────────────────────────────────────────────────────────

/** El día, por su título o por sus capítulos: «Aprender a agradecer», «Rut 3». */
export const nombreEnElGrupo = (
  t: TFunction,
  idioma: string,
  leen: LoQueSeLee,
  numero: number,
): string =>
  planDelGrupo(leen, idioma)?.dias[numero - 1]?.titulo ??
  textoDeLectura(t, leen.lecturas[numero - 1] ?? '');

/** Lo mismo dentro de una frase: el título de un día va entre comillas. */
export function nombreEnFrase(
  t: TFunction,
  idioma: string,
  leen: LoQueSeLee,
  numero: number,
): string {
  const lectura = nombreEnElGrupo(t, idioma, leen, numero);
  return planDelGrupo(leen, idioma) === null ? lectura : t('planes.grupo.guiado.dia', { lectura });
}

/** «Unos 10 minutos». En uno guiado cuenta también pensar, escribir y orar. */
export const duraEnElGrupo = (
  t: TFunction,
  idioma: string,
  leen: LoQueSeLee,
  numero: number,
): string =>
  tiempoEnFrase(
    t,
    planDelGrupo(leen, idioma)?.plan.guia.minutos ??
      minutosDeLectura(leen.lecturas[numero - 1] ?? ''),
  );

/**
 * Cómo se llama la lectura. La de un plan guiado lleva el título del plan en el idioma de quien la
 * propuso: si nadie le ha puesto otro, cada quien lo ve en el suyo.
 */
function tituloEnElIdioma(
  { titulo, ...leen }: LoQueSeLee & Pick<FichaDeLectura, 'titulo'>,
  idioma: string,
): string {
  const { guia } = leen;
  const plan = planDelGrupo(leen, idioma)?.plan;
  if (guia === null || plan === undefined) return titulo;
  const esElSuyo = IDIOMAS_DE_LOS_PLANES.some(
    (otro) => nombreQueCabe(planDeLaCasa(guia, otro)?.plan.titulo ?? '') === titulo,
  );
  return esElSuyo ? plan.titulo : titulo;
}

export const enElIdioma = <L extends LoQueSeLee & Pick<FichaDeLectura, 'titulo'>>(
  lectura: L,
  idioma: string,
): L => ({ ...lectura, titulo: tituloEnElIdioma(lectura, idioma) });

export const todasEnElIdioma = (lista: LecturasDelGrupo, idioma: string): LecturasDelGrupo => ({
  ...lista,
  lecturas: lista.lecturas.map((una) => enElIdioma(una, idioma)),
});

// ── Las semanas ──────────────────────────────────────────────────────────

/** Lo que hace falta de una ficha para saber sus semanas y qué se busca en cada una. */
export type ConSemanas = LoQueSeLee & Pick<FichaDeLectura, 'dias'>;

/**
 * Cada cuántas lecturas cambia la semana: siete en un plan guiado y, en los demás, las que se leen
 * en una semana. La misma cuenta que hace el servidor (`fn_semanas_de_lectura`): cambian juntas.
 */
export const lecturasPorSemana = ({ guia, dias }: Pick<FichaDeLectura, 'guia' | 'dias'>): number =>
  guia === null ? dias.length : DIAS_DE_UNA_SEMANA;

export const cuantasSemanasTiene = (ficha: ConSemanas): number =>
  cuantasSemanas(ficha.lecturas.length, lecturasPorSemana(ficha));

/** En qué semana cae esa lectura, desde la 1. */
export const semanaDeLaLectura = (ficha: ConSemanas, numero: number): number =>
  semanaDelDia(numero, ficha.lecturas.length, lecturasPorSemana(ficha));

/** Lo que busca el grupo en una semana. */
export interface ObjetivoDeUnaSemana {
  readonly texto: string;
  /** El de quien organiza. `null` si es el del plan. */
  readonly id: string | null;
}

export interface SemanaDelGrupo {
  readonly cual: number;
  readonly de: number;
  /** El que le pone el plan guiado. En los demás no tienen. */
  readonly titulo: string | null;
  /** `null` si nadie ha puesto ninguno. */
  readonly objetivo: ObjetivoDeUnaSemana | null;
  /** El del plan, aunque se haya cambiado: es a lo que se vuelve. */
  readonly delPlan: string | null;
}

export function semanaDelGrupo(
  ficha: ConSemanas & Pick<FichaDeLectura, 'objetivos'>,
  cual: number,
  idioma: string,
): SemanaDelGrupo {
  const suya = planDelGrupo(ficha, idioma)?.plan.guia.semanas[cual - 1];
  const puesto = ficha.objetivos?.find(({ semana }) => semana === cual);
  return {
    cual,
    de: cuantasSemanasTiene(ficha),
    titulo: suya?.titulo ?? null,
    objetivo:
      puesto !== undefined
        ? { texto: puesto.texto, id: puesto.id }
        : suya !== undefined
          ? { texto: suya.objetivo, id: null }
          : null,
    delPlan: suya?.objetivo ?? null,
  };
}

/** El plan de quien lo sigue, con los objetivos que ha cambiado su grupo. */
export function conObjetivosDelGrupo<P extends { readonly plan: Plan }>(
  porDentro: P,
  objetivos: readonly ObjetivoDelGrupo[],
): P {
  const { plan } = porDentro;
  if (plan.guia === undefined || objetivos.length === 0) return porDentro;
  const semanas = plan.guia.semanas.map((semana, i) => {
    const suyo = objetivos.find((uno) => uno.semana === i + 1);
    return suyo === undefined ? semana : { ...semana, objetivo: suyo.texto };
  });
  return { ...porDentro, plan: { ...plan, guia: { ...plan.guia, semanas } } };
}
