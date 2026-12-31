// Lo que se recuerda de un día a otro en un plan guiado: cómo va la semana, qué se propuso y no
// se ha dicho si se hizo, y qué se escribió al empezar.
//
// Todo sale de lo que hay en el teléfono. De un día sin escribir o de una acción sin hacer no se
// dice nada: no falta nada (invariante 12).
import { moverDia } from '@shared/i18n/calendario';
import { diaDe } from '@shared/i18n/fechas';

import {
  cuantasSemanas,
  diasDeLaSemana,
  semanaDelDia,
  type DiaGuiado,
  type Practica,
  type SemanaDelPlanGuiado,
} from '../models/guia';
import type { DiaCompletado, DiaPlan, Inscripcion, Plan } from '../models/plan';
import { separarLoEscrito, type LoEscrito } from './respuestas';

/** Lo que hace falta de un plan por dentro. */
export interface PlanGuiadoPorDentro {
  readonly plan: Plan;
  readonly dias: readonly DiaPlan[];
  readonly delUsuario: readonly DiaCompletado[];
  readonly inscripcion: Pick<Inscripcion, 'diaActual' | 'estado' | 'objetivos'>;
}

export type DiaConGuia = DiaPlan & { readonly guia: DiaGuiado };

export const tieneGuia = (dia: DiaPlan): dia is DiaConGuia => dia.guia !== undefined;

/** Lo que se contestó ese día, pregunta por pregunta. */
export const loEscritoEn = (dia: DiaPlan, reflexion: string): LoEscrito =>
  separarLoEscrito([dia.preguntas, ...(dia.guia?.preguntasEnOtrosIdiomas ?? [])], reflexion);

/** Un día de la semana, con lo que se hizo de él. */
export interface DiaRepasado {
  readonly numero: number;
  readonly titulo: string;
  /** Vacía si de ella no se deja rastro (`CuidadoDelDia`). */
  readonly accion: string;
  readonly leido: boolean;
  /** Lo que se escribió, sin las preguntas. Vacío si nada. */
  readonly escrito: string;
  readonly ilegible: boolean;
  readonly practica: Practica | null;
}

export interface SemanaPorDentro {
  /** Desde la 1. */
  readonly cual: number;
  readonly de: number;
  readonly titulo: string;
  readonly objetivo: string;
  readonly cumplido: boolean;
  readonly dias: readonly DiaRepasado[];
}

function repasar(
  { dias, delUsuario }: PlanGuiadoPorDentro,
  desde: number,
  hasta: number,
): readonly DiaRepasado[] {
  return dias.flatMap((dia) => {
    const { numero, titulo, guia } = dia;
    if (numero < desde || numero > hasta || guia === undefined) return [];
    const suyo = delUsuario.find((uno) => uno.numero === numero);
    const { respuestas, aparte } = loEscritoEn(dia, suyo?.reflexion ?? '');
    const reservada = guia.cuidado === 'reserva';
    return [
      {
        numero,
        titulo,
        accion: reservada ? '' : guia.accion,
        leido: typeof suyo?.completadoEn === 'string',
        escrito: [...respuestas, aparte].filter((parte) => parte !== '').join('\n'),
        ilegible: suyo?.ilegible === true,
        practica: reservada ? null : (suyo?.practica ?? null),
      },
    ];
  });
}

/** Una semana del plan. `null` si no es guiado, o si no tiene tantas. */
export function semanaPorDentro(
  parametros: PlanGuiadoPorDentro,
  cual: number,
): SemanaPorDentro | null {
  const { plan, dias, inscripcion } = parametros;
  const semana: SemanaDelPlanGuiado | undefined = plan.guia?.semanas[cual - 1];
  if (semana === undefined) return null;
  const { desde, hasta } = diasDeLaSemana(cual, dias.length);
  return {
    cual,
    de: cuantasSemanas(dias.length),
    ...semana,
    cumplido: inscripcion.objetivos?.includes(cual) ?? false,
    dias: repasar(parametros, desde, hasta),
  };
}

/** La semana por la que se va. */
export const semanaDeAhora = (parametros: PlanGuiadoPorDentro): SemanaPorDentro | null =>
  semanaPorDentro(
    parametros,
    semanaDelDia(parametros.inscripcion.diaActual, parametros.dias.length),
  );

/** Algo que se propuso otro día, y de lo que todavía no se ha dicho cómo fue. */
export interface LoPropuesto {
  readonly numero: number;
  readonly accion: string;
}

/**
 * Lo último que se propuso, para preguntar «¿Pudiste?». Solo lo último: una lista de cosas sin
 * hacer sería una deuda. Y no el mismo día: todavía hay tiempo.
 */
export function loQueSePropuso(
  { dias, delUsuario }: Pick<PlanGuiadoPorDentro, 'dias' | 'delUsuario'>,
  hoy: string,
): LoPropuesto | null {
  const ultimo = delUsuario
    .flatMap(({ numero, completadoEn, practica }) =>
      completadoEn === null ? [] : [{ numero, completadoEn, practica }],
    )
    .sort((a, b) => a.completadoEn.localeCompare(b.completadoEn))
    .at(-1);
  if (ultimo?.practica !== 'propuesta' || diaDe(ultimo.completadoEn) >= hoy) return null;
  const guia = dias.find(({ numero }) => numero === ultimo.numero)?.guia;
  return guia === undefined || guia.cuidado === 'reserva'
    ? null
    : { numero: ultimo.numero, accion: guia.accion };
}

/** Los que hacen que volver sea volver, y no seguir. */
const DIAS_SIN_VENIR = 4;

/**
 * ¿Se vuelve después de unos días? Solo sirve para dar la bienvenida y ofrecer algo más corto.
 * Cuántos días fueron no se dice, y nada cambia por ello.
 */
export function vuelveTrasUnosDias(
  delUsuario: readonly Pick<DiaCompletado, 'completadoEn'>[],
  hoy: string,
): boolean {
  const ultimo = delUsuario
    .flatMap(({ completadoEn }) => (completadoEn === null ? [] : [diaDe(completadoEn)]))
    .sort()
    .at(-1);
  return ultimo !== undefined && ultimo <= moverDia(hoy, -DIAS_SIN_VENIR);
}

/** Las acciones que se hicieron. Solo se cuentan estas: de las demás no se dice nada. */
export const cuantasHechas = (delUsuario: readonly Pick<DiaCompletado, 'practica'>[]): number =>
  delUsuario.filter(({ practica }) => practica === 'hecha').length;

export interface AntesYDespues {
  readonly pregunta: string;
  readonly antes: string;
  readonly despues: { readonly pregunta: string; readonly respuesta: string } | null;
}

/**
 * Lo primero que se escribió y lo último, para verlos juntos al terminar. `null` si al empezar no
 * se escribió nada: entonces no hay con qué compararse, y no se echa de menos.
 */
export function antesYDespues({
  dias,
  delUsuario,
}: Pick<PlanGuiadoPorDentro, 'dias' | 'delUsuario'>): AntesYDespues | null {
  const contestado = (dia: DiaPlan | undefined, cual: 'primera' | 'ultima') => {
    if (dia === undefined) return null;
    const reflexion = delUsuario.find(({ numero }) => numero === dia.numero)?.reflexion ?? '';
    const { respuestas } = loEscritoEn(dia, reflexion);
    const con = respuestas.flatMap((respuesta, i) =>
      respuesta === '' ? [] : [{ pregunta: dia.preguntas[i] ?? '', respuesta }],
    );
    return (cual === 'primera' ? con[0] : con.at(-1)) ?? null;
  };
  const primera = contestado(dias[0], 'primera');
  if (primera === null) return null;
  return {
    pregunta: primera.pregunta,
    antes: primera.respuesta,
    despues: dias.length < 2 ? null : contestado(dias.at(-1), 'ultima'),
  };
}
