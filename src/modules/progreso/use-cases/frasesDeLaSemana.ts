// Cómo se dice «Tu semana». Los números, siempre con su palabra: un «5» suelto no dice nada.
import type { TFunction } from 'i18next';

import { diaDeLaSemanaDe, escrituraDelCalendario } from '@shared/i18n/calendario';
import { enumerar } from '@shared/i18n/enumerar';

import type { DiaDeLaSemana, Indicador } from '../models/semana';

/** «5 hábitos», «4 días de lectura», «1 respondida». */
export const fraseDelIndicador = (t: TFunction, { que, cuantos }: Indicador): string =>
  t(`progreso.semana.${que}`, { count: cuantos });

/**
 * «Tu semana: 3 días con algo tuyo, martes, viernes y hoy». Para el lector de pantalla: qué
 * días son lo dice el dibujo, y él no lo ve.
 */
export function fraseDeLaSemana(
  t: TFunction,
  idioma: string,
  dias: readonly DiaDeLaSemana[],
): string {
  const { diaEnFrase } = escrituraDelCalendario(idioma);
  const nombres = dias.flatMap(({ dia, conAlgo }, cual) => {
    if (!conAlgo) return [];
    const esHoy = cual === dias.length - 1;
    return [esHoy ? t('progreso.hoy').toLocaleLowerCase(idioma) : diaEnFrase(diaDeLaSemanaDe(dia))];
  });
  return t('progreso.semana.leida', { count: nombres.length, lista: enumerar(nombres, idioma) });
}
