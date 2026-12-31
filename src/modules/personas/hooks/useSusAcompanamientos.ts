// De cada persona, su acompañamiento y si ha pedido hablar.
//
// Lo que ella enseña viene del servidor, y solo se pregunta si alguien participa.
import { useMemo } from 'react';

import type { Acompanamiento } from '@modules/acompanamiento/models/hojas';
import { useAcompanamientos } from '@modules/acompanamiento/hooks/useEntreDos';
import { useLosAcompanamientos, useRegistros } from '@modules/acompanamiento/hooks/useRegistros';
import { participa } from '@modules/acompanamiento/use-cases/reunir';
import { cargaFallida, type CargaFallida } from '@shared/errores/fallos';

import { susAcompanamientos, type SusAcompanamientos } from '../use-cases/acompanar';

const NINGUNO: readonly Acompanamiento[] = [];

export interface LosDeTodas {
  readonly suyos: SusAcompanamientos;
  /** Los que están en marcha con alguien que participa, con lo que enseña. */
  readonly enMarcha: readonly Acompanamiento[];
  readonly cargando: boolean;
  readonly sinCargar: CargaFallida | null;
}

export function useSusAcompanamientos(): LosDeTodas {
  const registros = useRegistros();
  const los = useLosAcompanamientos();
  const alguienParticipa =
    registros.data?.todos.some((uno) => uno.clase === 'vinculo' && participa(uno)) === true;
  const { datos = NINGUNO } = useAcompanamientos(alguienParticipa);
  return {
    suyos: useMemo(() => susAcompanamientos(los, datos), [los, datos]),
    enMarcha: datos,
    cargando: registros.isPending,
    sinCargar: cargaFallida(registros),
  };
}
