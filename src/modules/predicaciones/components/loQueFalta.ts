// Cuánto falta para tenerla lista: los pasos que quedan, y nada de si se va tarde.
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

import type { Paso } from '@shared/services/contenido/lider';

import { cuantosQuedan } from '../use-cases/gestionPredicaciones';

export interface LoQueFalta {
  /** «Quedan 2 pasos», o «Lista». */
  readonly texto: string;
  /** Lo que ya está hecho, de 0 a 1. */
  readonly parte: number;
}

/** Sin pasos no se sabe, y no se dice nada: `null`. */
export function useLoQueFalta(): (pasos: readonly Paso[]) => LoQueFalta | null {
  const { t } = useTranslation();
  return useCallback(
    (pasos) => {
      if (pasos.length === 0) return null;
      const quedan = cuantosQuedan(pasos);
      return {
        texto:
          quedan === 0
            ? t('predicaciones.pasos.lista')
            : t('predicaciones.pasos.quedan', { count: quedan }),
        parte: (pasos.length - quedan) / pasos.length,
      };
    },
    [t],
  );
}
