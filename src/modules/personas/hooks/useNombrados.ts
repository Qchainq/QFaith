// De los que se nombran en una cita, quién tiene ficha. Solo mira lo que hay en el teléfono.
import { useCallback, useMemo } from 'react';

import { useLosAcompanamientos } from '@modules/acompanamiento/hooks/useRegistros';

import { losNombrados, type Nombrado } from '../use-cases/enLaAgenda';
import { crearQuienEs } from '../use-cases/quienEs';
import { usePersonas } from './usePersonas';

export function useNombrados(): (nombres: readonly string[]) => readonly Nombrado[] {
  const personas = usePersonas().data?.todos;
  const los = useLosAcompanamientos();
  const quienEs = useMemo(() => crearQuienEs(personas ?? []), [personas]);
  return useCallback((nombres) => losNombrados(nombres, quienEs, los), [quienEs, los]);
}
