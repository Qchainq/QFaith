// El recuerdo del Memorial que nació de una meta cumplida, si sigue ahí.
import { useQuery } from '@tanstack/react-query';

import { useBuscarMemorial } from '@modules/memorial/hooks/useMemorial';
import type { Memorial } from '@modules/memorial/models/memorial';
import { useSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';

/** `null` si no hay ninguno, o se eliminó: entonces se puede guardar otro. */
export function useRecuerdoDeMeta(id: string | null): Memorial | null {
  const { usuarioId } = useSincronizacion();
  const buscar = useBuscarMemorial();
  const { data } = useQuery({
    queryKey: ['metas', usuarioId, 'recuerdo', id],
    queryFn: () => (id === null ? null : buscar(id)),
    enabled: id !== null,
    // Al volver del Memorial puede haber cambiado, y al cerrar no queda abierto.
    staleTime: 0,
    gcTime: 0,
  });
  return data ?? null;
}
