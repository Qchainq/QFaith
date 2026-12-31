import { useMemo } from 'react';

import { useLosAcompanamientos } from '@modules/acompanamiento/hooks/useRegistros';
import { configuracion } from '@shared/constants/configuracion';

import { modulosQueHay, type Modulo } from '../models/modulos';

/** Alguien le acompaña hoy. */
export function useLeAcompanan(): boolean {
  const { mios } = useLosAcompanamientos();
  return mios.some(({ fin }) => fin === null);
}

/** Los módulos que hoy llevan a alguna parte. */
export function useModulosQueHay(): readonly Modulo[] {
  const leAcompanan = useLeAcompanan();
  const { acompanante } = configuracion;
  return useMemo(() => modulosQueHay({ acompanante, leAcompanan }), [acompanante, leAcompanan]);
}
