// Cuándo es, dicho como se diría.
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

import { diasEntre } from '@modules/agenda/models/repeticion';
import { moverDia } from '@shared/i18n/calendario';
import { diaDeLaSemanaLegible, fechaLegible } from '@shared/i18n/fechas';
import { useHoraLegible } from '@shared/i18n/useHoraLegible';

import type { Predicacion } from '../models/predicacion';

/** Más lejos, «domingo, 10 de enero» podría ser de otro año. */
const SIN_DECIR_EL_ANO = 180;

/** «Hoy, 11:00», «Domingo, 10 de enero, 11:00». Sin fecha, `null`. */
export function useCuando(hoy: string): (de: Pick<Predicacion, 'fecha' | 'hora'>) => string | null {
  const { t, i18n } = useTranslation();
  const idioma = i18n.language;
  const legible = useHoraLegible();
  return useCallback(
    ({ fecha, hora }) => {
      if (fecha === null) return null;
      const dia =
        fecha === hoy
          ? t('agenda.cuando.hoy')
          : fecha === moverDia(hoy, 1)
            ? t('agenda.cuando.manana')
            : Math.abs(diasEntre(hoy, fecha)) <= SIN_DECIR_EL_ANO
              ? diaDeLaSemanaLegible(fecha, idioma)
              : fechaLegible(fecha, idioma);
      return hora === null ? dia : `${dia}, ${legible(hora)}`;
    },
    [t, idioma, legible, hoy],
  );
}
