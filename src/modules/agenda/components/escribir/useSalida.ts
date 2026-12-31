// «Sal a las 9:40»: lo que uno quiere saber del camino.
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

import { useHoraLegible } from '@shared/i18n/useHoraLegible';

import { horaDeSalir } from '../../use-cases/llegar';

/** `null` si no se sabe a qué hora es, o si no hay que ir. */
export function useSalida(): (hora: string | null, traslado: number | null) => string | null {
  const { t } = useTranslation();
  const legible = useHoraLegible();
  return useCallback(
    (hora, traslado) => {
      const salida = hora === null || traslado === null ? null : horaDeSalir(hora, traslado);
      if (salida === null) return null;
      const cual = salida.laVispera ? 'salLaVispera' : 'salA';
      return t(`agenda.escribir.${cual}`, { hora: legible(salida.hora) });
    },
    [t, legible],
  );
}
