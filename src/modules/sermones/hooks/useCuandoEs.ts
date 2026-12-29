// Para cuándo es lo que alguien se propuso, o cuándo lo hizo, dicho desde hoy.
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

import { diaDe, diaDesdeHoy, fechaBreve } from '@shared/i18n/fechas';

import type { AccionSermon } from '../models/sermon';

/** `null` si está por hacer y no es para ningún día: no hay nada que decir. */
export function useCuandoEs(): (accion: AccionSermon) => string | null {
  const { t, i18n } = useTranslation();
  return useCallback(
    ({ fechaLimite, completadaEn }) => {
      const hoy = diaDe(new Date().toISOString());
      const dia = completadaEn === null ? fechaLimite : diaDe(completadaEn);
      if (dia === null) return null;
      const visto = diaDesdeHoy(dia, i18n.language, hoy);
      if (completadaEn !== null) {
        return visto.cual === 'otro'
          ? t('sermones.acciones.hecho.otro', { dia: visto.escrito })
          : t(`sermones.acciones.hecho.${visto.cual === 'ayer' ? 'ayer' : 'hoy'}`);
      }
      // Pasó el día y sigue por hacer: se dice cuál era, sin reprochar nada.
      if (dia < hoy) {
        return t('sermones.acciones.para.pasado', { dia: fechaBreve(dia, i18n.language, hoy) });
      }
      return visto.cual === 'otro'
        ? t('sermones.acciones.para.otro', { dia: visto.escrito })
        : t(`sermones.acciones.para.${visto.cual === 'manana' ? 'manana' : 'hoy'}`);
    },
    [t, i18n.language],
  );
}
