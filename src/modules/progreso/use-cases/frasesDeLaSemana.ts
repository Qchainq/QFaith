// Cómo se dice «Tu semana». Los números, siempre con su palabra: un «5» suelto no dice nada.
import type { TFunction } from 'i18next';

import { enumerar } from '@shared/i18n/enumerar';

import type { Indicador, Semana } from '../models/semana';

/** «5 hábitos», «4 días de lectura», «1 respondida». */
export const fraseDelIndicador = (t: TFunction, { que, cuantos }: Indicador): string =>
  t(`progreso.semana.${que}`, { count: cuantos });

/** Todo seguido, para el lector de pantalla. Vacía si no hay nada. */
export function fraseDeLaSemana(
  t: TFunction,
  idioma: string,
  { indicadores, dias }: Semana,
): string {
  const conAlgo = dias.filter((uno) => uno.conAlgo).length;
  const cosas = indicadores.map((uno) => fraseDelIndicador(t, uno));
  return [
    ...(cosas.length === 0
      ? []
      : [t('progreso.semana.entera', { cosas: enumerar(cosas, idioma) })]),
    ...(conAlgo === 0 ? [] : [t('progreso.semana.conAlgo', { count: conAlgo })]),
  ].join('. ');
}
