import { pasajeDelDia } from '../models/versiculoDelDia';
import { usePasaje, type Pasaje } from './usePasaje';

export interface VersiculoDelDia extends Pasaje {
  /** Por dónde se abre. */
  readonly versiculo: number;
  /** El último, si son varios seguidos. */
  readonly hasta: number;
}

/**
 * `undefined` mientras se busca, y `null` si no se puede tener: es un añadido, y no se avisa.
 */
export function useVersiculoDelDia(dia: string): VersiculoDelDia | null | undefined {
  const pasaje = pasajeDelDia(dia);
  const leido = usePasaje(pasaje);
  if (leido === null || leido === undefined) return leido;
  return { ...leido, versiculo: pasaje.versiculoInicio, hasta: pasaje.versiculoFin };
}
