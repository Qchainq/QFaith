// De qué color es cada cosa de la agenda. Siempre con su nombre al lado: el color solo no
// se lo dice a todo el mundo.
import type { TFunction } from 'i18next';

import type { NombreTinte } from '@shared/theme/tokens';

import type { Origen, Renglon } from '../models/renglon';

export const TINTE_DE: Readonly<Record<Origen, NombreTinte>> = {
  cita: 'acento',
  tarea: 'neutro',
  habito: 'oliva',
  oracion: 'dorado',
  sermon: 'neutro',
  iglesia: 'marino',
};

/** «10:30 – 11:30». Sin hora de acabar, la de empezar; sin ninguna, `null`. */
export function deQueHoraAQueHora(t: TFunction, { hora, horaFin }: Renglon): string | null {
  if (hora === null) return horaFin === null ? null : t('agenda.hasta', { hora: horaFin });
  return horaFin === null ? hora : t('agenda.deHasta', { hora, horaFin });
}

/** «10:30 – 11:30 · Cafetería de la plaza». */
export const aQueHoraYDonde = (t: TFunction, renglon: Renglon): string =>
  [deQueHoraAQueHora(t, renglon), renglon.lugar].filter(Boolean).join(' · ');
