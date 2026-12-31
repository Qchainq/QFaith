// Cómo se dice «Tu semana». Los números, siempre con su palabra: un «5» suelto no dice nada.
import type { TFunction } from 'i18next';

import type { Indicador } from '../models/semana';

/** «5 hábitos», «4 días de lectura», «1 respondida». */
export const fraseDelIndicador = (t: TFunction, { que, cuantos }: Indicador): string =>
  t(`progreso.semana.${que}`, { count: cuantos });
