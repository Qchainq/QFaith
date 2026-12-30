// De qué color es cada cosa de la agenda, y cómo se dicen su día y su hora. El color va
// siempre con su nombre al lado: él solo no se lo dice a todo el mundo.
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

import { moverDia } from '@shared/i18n/calendario';
import { diaDeLaSemanaLegible, diaDesdeHoy, fechaBreve } from '@shared/i18n/fechas';
import { useHoraLegible } from '@shared/i18n/useHoraLegible';
import type { NombreTinte } from '@shared/theme/tokens';

import type { Origen, Renglon } from '../models/renglon';

export const TINTE_DE: Readonly<Record<Origen, NombreTinte>> = {
  cita: 'azul',
  tarea: 'dorado',
  habito: 'oliva',
  oracion: 'arcilla',
  // Es algo por hacer, venga de donde venga.
  sermon: 'dorado',
  iglesia: 'marino',
  cumple: 'arcilla',
  predicacion: 'azul',
  ensenanza: 'azul',
};

type DeQueHora = Pick<Renglon, 'hora' | 'horaFin'>;

/** «10:30 – 11:30». Sin hora de acabar, la de empezar; sin ninguna, `null`. */
export function useDeQueHoraAQueHora(): (de: DeQueHora) => string | null {
  const { t } = useTranslation();
  const legible = useHoraLegible();
  return useCallback(
    ({ hora, horaFin }) => {
      const acaba = horaFin === null ? null : legible(horaFin);
      if (hora === null) return acaba === null ? null : t('agenda.hasta', { hora: acaba });
      return acaba === null
        ? legible(hora)
        : t('agenda.deHasta', { hora: legible(hora), horaFin: acaba });
    },
    [t, legible],
  );
}

/** «Hoy, 29 de diciembre». Los demás, por su nombre: «Viernes, 1 de enero». */
export function useTituloDelDia(hoy: string): (dia: string) => string {
  const { t, i18n } = useTranslation();
  const idioma = i18n.language;
  return (dia) => {
    const cual = dia === hoy ? 'hoy' : dia === moverDia(hoy, 1) ? 'manana' : null;
    return cual === null
      ? diaDeLaSemanaLegible(dia, idioma)
      : t(`agenda.dias.${cual}`, { dia: fechaBreve(dia, idioma, hoy) });
  };
}

/** Para cuándo es algo por hacer: «Mañana, 20:00», «El sábado». Sin día, `null`. */
export function useParaCuando(hoy: string): (renglon: Renglon) => string | null {
  const { t, i18n } = useTranslation();
  const legible = useHoraLegible();
  return ({ dia, hora }) => {
    if (dia === '') return null;
    const visto = diaDesdeHoy(dia, i18n.language, hoy);
    const partes = { dia: visto.cual === 'otro' ? visto.escrito : '' };
    return hora === null
      ? t(`agenda.cuando.${visto.cual}`, partes)
      : t(`recordatorio.unica.${visto.cual}`, { ...partes, hora: legible(hora) });
  };
}
