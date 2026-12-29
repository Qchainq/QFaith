// Cuándo suena un recordatorio, dicho en una frase: «Cada día, 8:00 p. m.».
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

import { diaDe, diaDesdeHoy } from '@shared/i18n/fechas';
import { useHoraLegible } from '@shared/i18n/useHoraLegible';
import type { Repeticion } from '@shared/services/notificaciones/programacion';

export interface Cuando {
  /** `HH:MM`. */
  readonly hora: string;
  readonly repeticion: Repeticion;
}

export function useCuandoSuena(): (cuando: Cuando) => string {
  const { t, i18n } = useTranslation();
  const escribirHora = useHoraLegible();
  return useCallback(
    ({ hora: enElDia, repeticion }) => {
      const hora = escribirHora(enElDia);
      switch (repeticion.tipo) {
        case 'diaria':
          return t('recordatorio.diaria', { hora });
        case 'mensual':
          return t('recordatorio.mensual', { dia: repeticion.dia, hora });
        case 'unica': {
          const hoy = diaDe(new Date().toISOString());
          const visto = diaDesdeHoy(repeticion.fecha, i18n.language, hoy);
          return t(`recordatorio.unica.${visto.cual}`, {
            hora,
            ...(visto.cual === 'otro' ? { dia: visto.escrito } : {}),
          });
        }
        case 'semanal':
          return repeticion.dias.length === 1
            ? t(`recordatorio.semanal.${repeticion.dias[0]}`, { hora })
            : t('recordatorio.variosDias', { hora });
      }
    },
    [t, i18n.language, escribirHora],
  );
}
