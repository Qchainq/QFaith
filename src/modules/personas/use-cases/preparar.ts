// Lo que ayuda a preparar la próxima conversación con alguien, reunido de donde está.
//
// Cada cosa conserva el identificador que ya tiene en su sitio: así se sabe cuáles están ya en la
// cita, y llevarla dos veces es llevarla una.
//
// De las notas protegidas no sale nada, ni siquiera que las hay: esto se mira en una cafetería.
import { ideasDe, type Etapa } from '@modules/acompanamiento/models/etapas';
import type { HojaDeQuienEsAcompanado } from '@modules/acompanamiento/models/hojas';
import {
  estaEnPie,
  etapaDe,
  type Objetivo,
  type Proceso,
  type Propuesto,
  type Tema,
} from '@modules/acompanamiento/models/registros';
import type { Apunte, Ocasion } from '@modules/agenda/models/apunte';
import type { Encuentro } from '@modules/agenda/models/encuentro';
import { deLaVez, porTraer } from '@modules/agenda/use-cases/encuentros';
import type { Peticion } from '@modules/oracion/models/peticion';
import { LARGO_DE_UN_PASO, type Paso } from '@shared/services/contenido/lider';
import type { Referencia } from '@shared/services/contenido/referencia';

import { compromisosCon, fueConElla, type CompromisosCon } from './compromisosCon';
import { charlasDe, citasDe, type Momento } from './loQueViene';
import type { LoSuyo } from './repartir';

export interface ParaPreparar {
  readonly suyo: LoSuyo;
  /** Del acompañamiento, solo esto: las notas protegidas ni siquiera llegan aquí. */
  readonly proceso: Proceso | null;
  readonly hoja: HojaDeQuienEsAcompanado | null;
  readonly apuntes: readonly Apunte[];
  readonly momento: Momento;
}

export interface Preparacion {
  /** La última vez que hablaron. */
  readonly ultima: Encuentro | null;
  /** Lo que se quiso tratar entonces y no se llegó. */
  readonly pendientes: readonly Paso[];
  /** Lo que ella ha contado desde entonces, lo más reciente primero. */
  readonly haContado: HojaDeQuienEsAcompanado['avances'];
  readonly compromisos: CompromisosCon;
  /** Lo que falta por hablar o toca mirar, delante. */
  readonly objetivos: readonly Objetivo[];
  readonly propuestos: readonly Propuesto[];
  readonly temas: readonly Tema[];
  readonly oraciones: readonly Peticion[];
  readonly etapa: Etapa | null;
  readonly preguntas: readonly string[];
  readonly pasajes: readonly Referencia[];
}

const LO_QUE_HA_CONTADO = 3;

/** Los que ella propone y todavía no se han acogido. */
export const sinAcoger = (
  proceso: Pick<Proceso, 'objetivos'> | null,
  hoja: Pick<HojaDeQuienEsAcompanado, 'propuestos'> | null,
): readonly Propuesto[] =>
  (hoja?.propuestos ?? []).filter(
    ({ id }) => !(proceso?.objetivos ?? []).some((objetivo) => objetivo.id === id),
  );

const turnoDe = ({ estado, revisar }: Objetivo, hoy: string): number => {
  if (estado === 'porHablar') return 0;
  if (estado === 'acordado' && revisar !== null && revisar <= hoy) return 1;
  return estado === 'propuesto' ? 2 : 3;
};

export function preparar({ suyo, proceso, hoja, apuntes, momento }: ParaPreparar): Preparacion {
  const { hoy } = momento;
  const charlas = charlasDe(suyo, hoy);
  // La de los dos: de una reunión con más gente, lo escrito es de la reunión.
  const ultima = charlas.find(fueConElla) ?? charlas[0] ?? null;
  const ideas = ideasDe(proceso === null ? null : etapaDe(proceso));
  return {
    ultima,
    pendientes: ultima === null ? [] : porTraer(ultima, null),
    haContado: (hoja?.avances ?? [])
      .filter(({ dia }) => ultima === null || dia >= ultima.dia)
      .slice(0, LO_QUE_HA_CONTADO),
    compromisos: compromisosCon(suyo, apuntes, hoja?.hechos ?? [], hoy),
    objetivos: (proceso?.objetivos ?? [])
      .filter(estaEnPie)
      .sort((uno, otro) => turnoDe(uno, hoy) - turnoDe(otro, hoy)),
    propuestos: sinAcoger(proceso, hoja),
    temas: (proceso?.temas ?? []).filter(({ hasta }) => hasta === null),
    oraciones: suyo.peticiones.filter(({ estado }) => estado === 'active'),
    etapa: proceso === null ? null : etapaDe(proceso),
    preguntas: ideas.preguntas,
    pasajes: ideas.pasajes,
  };
}

/**
 * Las citas a las que se puede llevar, la que se propone la primera: la próxima de los dos y, si
 * no hay ninguna así, la más cercana.
 */
export function citasParaHablar(suyo: Pick<LoSuyo, 'citas'>, momento: Momento): readonly Ocasion[] {
  const proximas = citasDe(suyo, momento).proximas.filter(({ apunte }) => apunte.bloque === null);
  const deLosDos = proximas.find(({ apunte }) => fueConElla(apunte));
  return deLosDos === undefined
    ? proximas
    : [deLosDos, ...proximas.filter((una) => una !== deLosDos)];
}

/** Los puntos que esa cita ya lleva. */
export const yaLleva = (
  encuentros: readonly Encuentro[],
  { apunte: { id }, dia }: Ocasion,
): ReadonlySet<string> =>
  new Set((deLaVez(encuentros, { apunteId: id, dia })?.puntos ?? []).map((punto) => punto.id));

/** Un punto por tratar. Lo muy largo se recorta: en la cita hace falta acordarse, no leerlo. */
export const comoPunto = (id: string, texto: string): Paso => ({
  id,
  texto: texto.length <= LARGO_DE_UN_PASO ? texto : `${texto.slice(0, LARGO_DE_UN_PASO - 1)}…`,
  hecho: false,
});

/** Una pregunta de las que se proponen. Siempre la misma, para no llevarla dos veces. */
export const idDePregunta = (etapa: Etapa | null, cual: string): string =>
  `pregunta:${etapa ?? 'primerContacto'}:${cual}`;
