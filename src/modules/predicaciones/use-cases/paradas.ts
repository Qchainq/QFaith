// Las cinco paradas del taller, y por cuál se va.
import type { Predicacion } from '../models/predicacion';
import { tieneAlgo } from './bloques';
import { contestadoEn } from './estudio';
import type { Reparto } from './gestionPredicaciones';
import { bloquesDe } from './taller';

/** El camino de la hoja en blanco al púlpito. Se entra por cualquiera, y se salta la que se quiera. */
export const PARADAS = ['pasaje', 'estudio', 'idea', 'bosquejo', 'ensayo'] as const;
export type Parada = (typeof PARADAS)[number];

type LoQueHaceFalta = Pick<
  Predicacion,
  'pasajes' | 'estudio' | 'idea' | 'proposito' | 'bosquejo' | 'bloques' | 'ensayos'
>;

/** ¿Hay algo suyo en esa parada? Es para enseñarlo, no para contar lo que falta. */
export function hayAlgoEn(predicacion: LoQueHaceFalta, parada: Parada): boolean {
  const { pasajes, estudio, idea, proposito, ensayos } = predicacion;
  switch (parada) {
    case 'pasaje':
      return pasajes.length > 0;
    case 'estudio':
      return contestadoEn('estudio', estudio).length > 0 || estudio.apuntes.trim() !== '';
    case 'idea':
      return (
        idea.trim() !== '' ||
        Object.values(proposito).some((uno) => uno.trim() !== '') ||
        contestadoEn('idea', estudio).length > 0
      );
    case 'bosquejo':
      return bloquesDe(predicacion).some(tieneAlgo);
    case 'ensayo':
      return ensayos.length > 0;
  }
}

/**
 * Por dónde seguir: la última en la que se ha escrito.
 *
 * Elegir el pasaje y poner la idea es cosa de una vez, así que de esas se pasa a la
 * siguiente. A las demás se vuelve muchas veces.
 */
export function paradaEnLaQueVa(predicacion: LoQueHaceFalta): Parada {
  const ultima = [...PARADAS].reverse().find((parada) => hayAlgoEn(predicacion, parada));
  if (ultima === undefined) return 'pasaje';
  if (ultima === 'pasaje') return 'estudio';
  return ultima === 'idea' && predicacion.idea.trim() !== '' ? 'bosquejo' : ultima;
}

export const siguienteParada = (parada: Parada): Parada | null =>
  PARADAS[PARADAS.indexOf(parada) + 1] ?? null;

/**
 * Con la que se está: la próxima que toca y, si ninguna tiene día, la última en la que se
 * escribió. `null` si no se prepara ninguna.
 */
export const conLaQueSeEsta = ({
  vienen,
  sinFecha,
}: Pick<Reparto, 'vienen' | 'sinFecha'>): Predicacion | null =>
  vienen[0] ??
  sinFecha.reduce<Predicacion | null>(
    (ultima, una) => (ultima === null || una.actualizadoEn > ultima.actualizadoEn ? una : ultima),
    null,
  );
