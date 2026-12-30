// Las notas de voz: cuánto pueden durar y cómo se dice lo que duran.
import type { TFunction } from 'i18next';

/**
 * El máximo de una grabación. Con la calidad de `audioExpo` son unos 5 MB, la décima parte
 * de lo que se puede adjuntar. No es más larga por lo que tarda en cifrarse: mientras tanto
 * el teléfono no responde, y en uno modesto serían ya muchos segundos.
 */
export const MAXIMO_SEGUNDOS = 20 * 60;

/** Lo que se adelanta o se atrasa de una vez. */
export const SALTO_SEGUNDOS = 15;

const enPartes = (segundos: number): { readonly minutos: number; readonly resto: number } => {
  const enteros = Math.max(0, Math.floor(segundos));
  return { minutos: Math.floor(enteros / 60), resto: enteros % 60 };
};

/** «1:05», para verlo. */
export function enReloj(segundos: number): string {
  const { minutos, resto } = enPartes(segundos);
  return `${minutos}:${String(resto).padStart(2, '0')}`;
}

/** «1 minuto y 5 segundos», para oírlo: «1:05» lo leería como una hora. */
export function enPalabras(t: TFunction, segundos: number): string {
  const { minutos, resto } = enPartes(segundos);
  const losMinutos = t('archivos.voz.minutos', { count: minutos });
  const losSegundos = t('archivos.voz.segundos', { count: resto });
  if (minutos === 0) return losSegundos;
  if (resto === 0) return losMinutos;
  return t('archivos.voz.minutosYSegundos', { minutos: losMinutos, segundos: losSegundos });
}
