// Lo que hay de cada persona en la agenda y en la oración.
//
// Aparte de `usePersonas`, que no puede preguntar por ellas: son ellas las que le preguntan.
import { useMemo } from 'react';

import type { Apunte } from '@modules/agenda/models/apunte';
import type { Encuentro } from '@modules/agenda/models/encuentro';
import { useApuntes } from '@modules/agenda/hooks/useAgenda';
import { useEncuentros } from '@modules/agenda/hooks/useEncuentros';
import { usePeticiones } from '@modules/oracion/hooks/useOracion';
import { cargaFallida, type CargaFallida } from '@shared/errores/fallos';

import type { Persona } from '../models/persona';
import { repartir, type Reparto } from '../use-cases/repartir';
import { usePersonas } from './usePersonas';

const NINGUNO: readonly never[] = [];

export interface PersonasYLoSuyo {
  readonly personas: readonly Persona[];
  readonly reparto: Reparto;
  /** Todo lo de la agenda: lo que uno se llevó de una charla no nombra a nadie. */
  readonly apuntes: readonly Apunte[];
  readonly encuentros: readonly Encuentro[];
  /** Personas que hay y no se pueden abrir. */
  readonly ilegibles: number;
  readonly cargando: boolean;
  readonly sinCargar: CargaFallida | null;
  /** Se tienen las personas, pero no todo lo que hay de ellas. */
  readonly faltaAlgo: CargaFallida | null;
}

export function useLoSuyo(): PersonasYLoSuyo {
  const personas = usePersonas();
  const apuntes = useApuntes();
  const encuentros = useEncuentros();
  const peticiones = usePeticiones();

  const todas = personas.data?.todos ?? NINGUNO;
  const suyosApuntes = apuntes.data?.apuntes ?? NINGUNO;
  const suyosEncuentros = encuentros.data?.todos ?? NINGUNO;
  const suyasPeticiones = peticiones.data?.peticiones ?? NINGUNO;
  return {
    personas: todas,
    apuntes: suyosApuntes,
    encuentros: suyosEncuentros,
    reparto: useMemo(
      () =>
        repartir(todas, {
          apuntes: suyosApuntes,
          encuentros: suyosEncuentros,
          peticiones: suyasPeticiones,
        }),
      [todas, suyosApuntes, suyosEncuentros, suyasPeticiones],
    ),
    ilegibles: personas.data?.ilegibles ?? 0,
    // Todo a la vez: si las citas llegaran después, la lista cambiaría de orden bajo el dedo.
    cargando: [personas, apuntes, encuentros, peticiones].some(({ isPending }) => isPending),
    sinCargar: cargaFallida(personas),
    faltaAlgo: cargaFallida(apuntes, encuentros, peticiones),
  };
}
