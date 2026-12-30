// Predicaciones que van seguidas y tienen un nombre en común.
import { igualar } from '@shared/services/contenido/palabras';

import type { Predicacion, PredicacionPorGuardar } from '../models/predicacion';
import { ultimoDiaDado } from './gestionPredicaciones';

export interface SerieDePredicaciones {
  readonly nombre: string;
  /** Las que tienen día, o ya se dieron, en orden, y detrás las que todavía no. */
  readonly suyas: readonly Predicacion[];
}

/** «El buen Pastor» y «el buen pastor » son la misma. */
const claveDeSerie = (serie: string): string => igualar(serie).trim().replace(/\s+/g, ' ');

const alFinal = '9999-99-99';
const enOrden = (una: Predicacion, otra: Predicacion): number => {
  const de = ({ fecha, hora, veces, creadoEn, id }: Predicacion): string =>
    [fecha ?? ultimoDiaDado(veces) ?? alFinal, hora ?? '', creadoEn, id].join(' ');
  return de(una) < de(otra) ? -1 : 1;
};

/** Las que hay. La que se ha tocado hace menos, primero, que es con la que se está. */
export function seriesDe(predicaciones: readonly Predicacion[]): readonly SerieDePredicaciones[] {
  const porClave = new Map<string, Predicacion[]>();
  for (const una of predicaciones) {
    const clave = claveDeSerie(una.serie);
    if (clave !== '') porClave.set(clave, [...(porClave.get(clave) ?? []), una]);
  }
  const ultimaDe = (suyas: readonly Predicacion[]): Predicacion =>
    suyas.reduce((ultima, una) => (una.actualizadoEn > ultima.actualizadoEn ? una : ultima));
  return [...porClave.values()]
    .map((suyas) => ({ suyas, ultima: ultimaDe(suyas) }))
    .sort((una, otra) => (una.ultima.actualizadoEn > otra.ultima.actualizadoEn ? -1 : 1))
    .map(({ suyas, ultima }) => ({
      // Como se escribió la última vez.
      nombre: ultima.serie.trim(),
      suyas: [...suyas].sort(enOrden),
    }));
}

/** La serie a la que pertenece, o `null` si va suelta. */
export const serieDe = (
  predicaciones: readonly Predicacion[],
  { serie }: Pick<Predicacion, 'serie'>,
): SerieDePredicaciones | null =>
  claveDeSerie(serie) === ''
    ? null
    : (seriesDe(predicaciones).find(({ nombre }) => claveDeSerie(nombre) === claveDeSerie(serie)) ??
      null);

/** «Otra de esta serie»: lo que comparte con la última, para no volver a ponerlo. */
export function otraDeLaSerie({ nombre, suyas }: SerieDePredicaciones): Pick<
  PredicacionPorGuardar,
  'clase' | 'hora' | 'lugar'
> & {
  readonly serie: string;
  readonly minutos: number | null;
} {
  const ultima = suyas.at(-1);
  return {
    serie: nombre,
    clase: ultima?.clase ?? 'predicacion',
    hora: ultima?.hora ?? null,
    lugar: ultima?.lugar ?? '',
    minutos: ultima?.minutos ?? null,
  };
}
