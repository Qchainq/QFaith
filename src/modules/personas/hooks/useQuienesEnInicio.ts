// Quiénes salen hoy en Inicio. Ninguna, si se quitaron o si todavía no se sabe bien.
import { useMemo } from 'react';

import { moverDia } from '@shared/i18n/calendario';

import { paraAcompanar } from '../use-cases/acompanar';
import { quienesEnInicio, sinLasDeGrupo, type EnInicio } from '../use-cases/enInicio';
import { DIAS_DE_PRONTO, enOrden, type Momento } from '../use-cases/loQueViene';
import { useLoSuyo } from './useLoSuyo';
import { useSalenEnInicio } from './useSalenEnInicio';
import { useSusAcompanamientos } from './useSusAcompanamientos';

export function useQuienesEnInicio({ hoy, hora }: Momento): readonly EnInicio[] {
  const { salen } = useSalenEnInicio();
  const { personas, reparto, cargando, sinCargar, faltaAlgo } = useLoSuyo();
  const { suyos, cargando: sinSaber } = useSusAcompanamientos();
  // Sin haber abierto las citas se propondría escribir a quien se ve esta tarde.
  const seSabe =
    salen === true && !cargando && !sinSaber && sinCargar === null && faltaAlgo === null;
  return useMemo(() => {
    if (!seSabe) return [];
    const momento = { hoy, hora };
    return quienesEnInicio(
      enOrden(personas, sinLasDeGrupo(reparto), momento),
      paraAcompanar(personas, { reparto, acompanamientos: suyos }, momento, {
        hasta: moverDia(hoy, DIAS_DE_PRONTO - 1),
      }),
      hoy,
    );
  }, [seSabe, personas, reparto, suyos, hoy, hora]);
}
