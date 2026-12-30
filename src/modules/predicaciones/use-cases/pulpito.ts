// Lo que se tiene delante al hablar, por dónde se va y cuánto queda.
import type { Bloque } from '@shared/services/contenido/predicacion';
import { claveDeReferencia, type Referencia } from '@shared/services/contenido/referencia';

import type { Predicacion } from '../models/predicacion';
import { bloqueNuevo, tieneAlgo } from './bloques';
import { duracionDe } from './duracion';
import { bloquesDe } from './taller';

/** El de quien va a hablar sin bosquejo, solo con la idea y los pasajes. */
export const SOLO_LA_IDEA = 'soloLaIdea';

type LoQueSeDa = Pick<
  Predicacion,
  'titulo' | 'idea' | 'pasajes' | 'bosquejo' | 'bloques' | 'minutos'
>;

/** Una hoja en blanco no dice nada, ni siquiera su nombre. Con su tiempo puesto, sí. */
const diceQueToca = (parte: Bloque): boolean =>
  tieneAlgo(parte) || parte.clase !== 'libre' || parte.minutos !== null;

/**
 * Las partes que se dan, en orden.
 *
 * Las que están sin escribir salen con su nombre: hay quien prepara el llamado de memoria, y
 * que falte al llegar a él, delante de la gente, es un susto. Con `conVacias` a falso, no.
 *
 * Quien no hizo bosquejo tiene al menos su idea y sus pasajes.
 */
export function partesParaDar(
  predicacion: LoQueSeDa,
  { conVacias = true }: { readonly conVacias?: boolean } = {},
): readonly Bloque[] {
  const todas = bloquesDe(predicacion);
  if (todas.some(tieneAlgo)) return todas.filter(conVacias ? diceQueToca : tieneAlgo);
  const { titulo, idea, pasajes } = predicacion;
  if (idea.trim() === '' && pasajes.length === 0) return [];
  return [bloqueNuevo('libre', { id: SOLO_LA_IDEA, titulo, texto: idea.trim(), pasajes })];
}

/** Cuántas de las que se pueden dar están sin escribir. Hay que saberlo antes de empezar. */
export const cuantasSinEscribir = (predicacion: LoQueSeDa): number =>
  partesParaDar(predicacion).length - partesParaDar(predicacion, { conVacias: false }).length;

/** Por cuál se va. La que ya no está, porque se quitó mientras tanto, es volver al principio. */
export const posicionDe = (partes: readonly Bloque[], id: string): number =>
  Math.max(
    0,
    partes.findIndex((parte) => parte.id === id),
  );

/** Lo que se quería que durase o, sin haberlo dicho, lo que suman sus partes. */
export function segundosPrevistos(
  { minutos }: Pick<Predicacion, 'minutos'>,
  partes: readonly Bloque[],
): number | null {
  if (minutos !== null) return minutos * 60;
  const suman = partes.reduce((suma, parte) => suma + duracionDe(parte).segundos, 0);
  return suman === 0 ? null : suman;
}

/**
 * Los minutos que quedan, o los que se llevan de más. Se dicen igual: nadie que está hablando
 * necesita una alarma.
 */
export function loQueQueda(
  previstos: number,
  ms: number,
): { readonly quedan: number } | { readonly deMas: number } {
  const resto = previstos - Math.floor(ms / 1000);
  return resto > -60
    ? { quedan: Math.max(0, Math.ceil(resto / 60)) }
    : { deMas: Math.floor(-resto / 60) };
}

/** Cuánto se ha llenado la línea de una parte. Sin nada previsto, no hay línea. */
export function loLlenoDe(parte: Bloque, ms: number): number | null {
  const { segundos } = duracionDe(parte);
  return segundos === 0 ? null : Math.min(1, ms / 1000 / segundos);
}

/** Todos los pasajes que se van a abrir, cada uno una vez: los suyos y los de cada parte. */
export function pasajesParaDar(
  predicacion: LoQueSeDa,
  partes: readonly Bloque[],
): readonly Referencia[] {
  const todos = [...predicacion.pasajes, ...partes.flatMap(({ pasajes }) => pasajes)];
  return [...new Map(todos.map((uno) => [claveDeReferencia(uno), uno])).values()];
}
