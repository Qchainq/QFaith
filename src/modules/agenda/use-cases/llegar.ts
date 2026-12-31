// Cuánto se tarda en llegar a los sitios, y a qué hora hay que salir.
import { igualar } from '@shared/services/contenido/palabras';
import { aHora, aMinutoDelDia } from '@shared/services/notificaciones/programacion';

import type { Apunte } from '../models/apunte';

const UN_DIA = 1440;

/**
 * Lo que se dijo otra vez de ir a ese sitio, para no volver a decirlo. De la más reciente: quien
 * se muda tarda otra cosa.
 */
export function trasladoConocido(
  lugar: string,
  apuntes: readonly Pick<Apunte, 'clase' | 'lugar' | 'traslado' | 'fecha'>[],
): number | null {
  const cual = igualar(lugar).trim();
  if (cual === '') return null;
  let ultima: { readonly fecha: string; readonly traslado: number } | null = null;
  for (const { clase, lugar: otro, traslado, fecha } of apuntes) {
    if (clase !== 'cita' || traslado === null || igualar(otro).trim() !== cual) continue;
    if (ultima === null || (fecha ?? '') > ultima.fecha) ultima = { fecha: fecha ?? '', traslado };
  }
  return ultima?.traslado ?? null;
}

export interface Salida {
  /** `HH:MM`. */
  readonly hora: string;
  /** Hay que salir la noche de antes. */
  readonly laVispera: boolean;
}

/** `null` si la hora todavía no se entiende. */
export function horaDeSalir(hora: string, traslado: number): Salida | null {
  const empieza = aMinutoDelDia(hora);
  if (empieza === null) return null;
  const sale = empieza - traslado;
  return { hora: aHora((sale + UN_DIA) % UN_DIA), laVispera: sale < 0 };
}
