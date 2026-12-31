// De qué va la oración de cada día, y en qué momentos se parte.
//
// Los textos invitan y callan. No hablan como Dios, no dicen lo que Dios va a hacer y no piden
// sentir nada (invariantes 11 y 12).
import type { Ritmo } from '@modules/agenda/models/organizacion';

/** Uno por día de la semana, de lunes a domingo. */
const TEMAS_DE_LA_SEMANA = [
  'agradecer',
  'pedirPorLosTuyos',
  'escuchar',
  'interceder',
  'soltar',
  'perdonar',
  'alabar',
] as const;

/** `comoEstas`: quien ya ha dicho cómo está su corazón ora desde ahí. */
export type TemaDeOracion = (typeof TEMAS_DE_LA_SEMANA)[number] | 'comoEstas';

export const TEMAS_DE_ORACION: readonly TemaDeOracion[] = [...TEMAS_DE_LA_SEMANA, 'comoEstas'];

/** @param dia De 1, lunes, a 7, domingo. */
export const temaDelDia = (dia: number): TemaDeOracion =>
  TEMAS_DE_LA_SEMANA[dia - 1] ?? TEMAS_DE_LA_SEMANA[0];

/** Parar, traer algo a la memoria, decirlo, quedarse un poco y volver al día. */
export type MomentoDeOracion = 'pausa' | 'mira' | 'habla' | 'quedate' | 'sigue';

/** `habla` se entiende sola: es lo que queda cuando solo hay un minuto. */
export const MOMENTOS_DE: Readonly<Record<Ritmo, readonly MomentoDeOracion[]>> = {
  breve: ['habla'],
  normal: ['pausa', 'habla', 'sigue'],
  conCalma: ['pausa', 'mira', 'habla', 'quedate', 'sigue'],
};

/** Un minuto por momento. Es lo que se propone: nada pasa solo ni se cuenta. */
export const minutosDeOrar = (ritmo: Ritmo): number => MOMENTOS_DE[ritmo].length;
