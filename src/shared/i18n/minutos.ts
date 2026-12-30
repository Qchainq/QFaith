// Cuánto dura algo, en minutos. Lo que se midió no es redondo, y redondearlo haría que las
// partes no sumaran lo que duró todo.
import type { TFunction } from 'i18next';

/** «5 min», y si no son redondos, «1:27 min». */
export function minutosLegibles(t: TFunction, minutos: number): string {
  const segundos = Math.round(minutos * 60);
  const enteros = Math.floor(segundos / 60);
  const resto = segundos % 60;
  return resto === 0
    ? t('contenido.minutos', { count: enteros })
    : t('contenido.minutosYSegundos', { tiempo: `${enteros}:${String(resto).padStart(2, '0')}` });
}
