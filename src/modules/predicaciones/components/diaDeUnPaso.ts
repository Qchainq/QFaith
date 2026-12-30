// El día de un paso, dicho como se diría: «Hoy», «El jueves», «El 14 de enero».
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

import { diaDesdeHoy, diaYMesCorto } from '@shared/i18n/fechas';

import type { PasoConDia } from '../models/predicacion';

/** `null` si no tiene, si ya está hecho o si su día pasó: de los días pasados no se dice nada. */
export function useDiaDeUnPaso(
  hoy: string,
): (paso: Pick<PasoConDia, 'dia' | 'hecho'>) => string | null {
  const { t, i18n } = useTranslation();
  const idioma = i18n.language;
  return useCallback(
    ({ dia, hecho }) => {
      if (dia === null || hecho || dia < hoy) return null;
      const visto = diaDesdeHoy(dia, idioma, hoy);
      if (visto.cual !== 'otro') return t(`calendario.desdeHoy.${visto.cual}`);
      // En diciembre se prepara lo de enero: de qué año es solo se dice si está a más de uno.
      const aMenosDeUnAno = dia < `${Number(hoy.slice(0, 4)) + 1}${hoy.slice(4)}`;
      const cruzaDeAno = dia.slice(0, 4) !== hoy.slice(0, 4) && aMenosDeUnAno;
      return t('calendario.eseDia', {
        dia: cruzaDeAno ? diaYMesCorto(dia, idioma) : visto.escrito,
      });
    },
    [t, idioma, hoy],
  );
}
