// Cuándo suena un recordatorio, dicho en una frase: «Cada día, 8:00 p. m.».
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

import { useFechaLegible } from '@shared/i18n/useFechaLegible';
import { useHoraLegible } from '@shared/i18n/useHoraLegible';
import type { Repeticion } from '@shared/services/notificaciones/programacion';

export interface Cuando {
  /** `HH:MM`. */
  readonly hora: string;
  readonly repeticion: Repeticion;
}

export function useCuandoSuena(): (cuando: Cuando) => string {
  const { t } = useTranslation();
  const legible = useFechaLegible();
  const escribirHora = useHoraLegible();
  return useCallback(
    ({ hora: enElDia, repeticion }) => {
      const hora = escribirHora(enElDia);
      switch (repeticion.tipo) {
        case 'diaria':
          return t('recordatorio.diaria', { hora });
        case 'mensual':
          return t('recordatorio.mensual', { dia: repeticion.dia, hora });
        case 'unica':
          return t('recordatorio.unica', { fecha: legible(repeticion.fecha), hora });
        case 'semanal':
          return repeticion.dias.length === 1
            ? t(`recordatorio.semanal.${repeticion.dias[0]}`, { hora })
            : t('recordatorio.variosDias', { hora });
      }
    },
    [t, legible, escribirHora],
  );
}
