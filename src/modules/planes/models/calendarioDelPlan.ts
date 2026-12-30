// Qué día toca cada lectura, y cuándo se terminaría.
//
// **Todo se cuenta hacia delante, desde hoy.** La lectura por la que se va cae en el primer
// día de lectura que haya desde ahora, por mucho que haga que no se abre el plan: si alguien
// lo deja dos semanas, la fecha del final se mueve dos semanas y ya está. De lo que pasó no se
// cuenta nada, ni hay con qué: aquí no llega cuándo se empezó. El plan avanza cuando alguien
// lee, nunca cuando pasa el tiempo (invariante 12).
//
// Un día es `AAAA-MM-DD` y se cuenta sin horas ni husos, como en la agenda.
import { diaDeLaSemanaDe, moverDia, moverMes, mesDe, ultimoDiaDe } from '@shared/i18n/calendario';

import type { Descanso } from './planPropio';

/** Qué días se lee. */
export interface DiasDeLectura {
  /** De 1, lunes, a 7, domingo. */
  readonly dias: readonly number[];
  /** Los que para el grupo. Fuera de un grupo, ninguno. */
  readonly descansos?: readonly Descanso[] | undefined;
}

const seDescansa = (dia: string, descansos: readonly Descanso[] = []): boolean =>
  descansos.some(({ desde, hasta }) => desde <= dia && dia <= hasta);

/** ¿Se lee ese día? */
export const tocaLeer = (dia: string, { dias, descansos }: DiasDeLectura): boolean =>
  dias.includes(diaDeLaSemanaDe(dia)) && !seDescansa(dia, descansos);

/** Más allá no se busca: un descanso de años sería un dato roto, y no puede colgar nada. */
const LO_MAS_LEJOS = 3660;

/** El primer día de lectura desde ese, él incluido. Si no lo hay, el mismo. */
export function primerDiaDeLectura(desde: string, cuales: DiasDeLectura): string {
  let dia = desde;
  for (let i = 0; i < LO_MAS_LEJOS; i += 1) {
    if (tocaLeer(dia, cuales)) return dia;
    dia = moverDia(dia, 1);
  }
  return desde;
}

/** Cuántos días de lectura hay entre dos, los dos incluidos. Ninguno si van al revés. */
export function contarDiasDeLectura(desde: string, hasta: string, cuales: DiasDeLectura): number {
  let cuantos = 0;
  for (let dia = desde; dia <= hasta; dia = moverDia(dia, 1)) {
    if (tocaLeer(dia, cuales)) cuantos += 1;
  }
  return cuantos;
}

export interface LecturaConDia {
  readonly numero: number;
  readonly dia: string;
}

export interface ParaElCalendario extends DiasDeLectura {
  /** Las que quedan por leer, en orden, empezando por la que toca. */
  readonly pendientes: readonly number[];
  readonly hoy: string;
  /** Si hoy ya se ha leído, la siguiente cae en otro día. */
  readonly leidoHoy: boolean;
  /** Desde cuándo se quiere empezar. Si ya ha llegado, no cuenta. */
  readonly empieza?: string | null | undefined;
}

/** El primer día en el que puede caer la que toca. */
export function desdeCuandoSeLee(
  plan: Pick<ParaElCalendario, 'hoy' | 'leidoHoy' | 'empieza' | 'dias' | 'descansos'>,
): string {
  const { hoy, leidoHoy, empieza = null } = plan;
  const desde = leidoHoy ? moverDia(hoy, 1) : hoy;
  return primerDiaDeLectura(empieza !== null && empieza > desde ? empieza : desde, plan);
}

/** Qué día toca cada una de las que quedan. */
export function calendarioDelPlan(plan: ParaElCalendario): readonly LecturaConDia[] {
  let dia = desdeCuandoSeLee(plan);
  return plan.pendientes.map((numero, i) => {
    if (i > 0) dia = primerDiaDeLectura(moverDia(dia, 1), plan);
    return { numero, dia };
  });
}

/** Hacia cuándo se terminaría, o `null` si no queda nada. */
export const cuandoTermina = (calendario: readonly LecturaConDia[]): string | null =>
  calendario.at(-1)?.dia ?? null;

// ── Cuánto tiempo ────────────────────────────────────────────────────────

/** Lo que se contesta a «¿En cuánto tiempo?». */
export type Plazo =
  | { readonly clase: 'dias' | 'semanas' | 'meses' | 'anos'; readonly cuantos: number }
  | { readonly clase: 'hasta'; readonly dia: string }
  /** No es un tiempo, sino un ritmo: el tiempo sale de él. */
  | { readonly clase: 'alDia'; readonly capitulos: number };

/** El mismo día de otro mes, o el último si no lo tiene: el 31 de enero, el 28 de febrero. */
function moverMeses(dia: string, cuantos: number): string {
  const ultimo = ultimoDiaDe(moverMes(mesDe(dia), cuantos));
  const mismo = `${ultimo.slice(0, 8)}${dia.slice(8)}`;
  return mismo > ultimo ? ultimo : mismo;
}

/**
 * El último día de un plazo que empieza ese día, él incluido: un año desde el 30 de diciembre
 * acaba el 29. `null` si lo que se ha dicho es un ritmo.
 */
export function finDelPlazo(empieza: string, plazo: Plazo): string | null {
  switch (plazo.clase) {
    case 'dias':
      return moverDia(empieza, plazo.cuantos - 1);
    case 'semanas':
      return moverDia(empieza, plazo.cuantos * 7 - 1);
    case 'meses':
      return moverDia(moverMeses(empieza, plazo.cuantos), -1);
    case 'anos':
      return moverDia(moverMeses(empieza, plazo.cuantos * 12), -1);
    case 'hasta':
      return plazo.dia;
    case 'alDia':
      return null;
  }
}
