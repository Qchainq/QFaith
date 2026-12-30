// Las metas tal como están guardadas. Aparte de `useMetas`, que las cuenta: lo que se apunta en
// ellas también entra en «Tu semana» y en Progreso.
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';

import { useSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import type { Lectura } from '@shared/services/contenido/repositorioCifrado';
import { claveDeDominio, clavesDerivadas } from '@shared/services/keys/servicioClaves';

import type { ContenidoMeta } from '../models/meta';
import { crearRepositorioMetas, type RepositorioMetas } from '../repositories/repositorioMetas';

export const clavesDeMetas = {
  todo: (usuarioId: string) => ['metas', usuarioId] as const,
  lista: (usuarioId: string) => ['metas', usuarioId, 'lista'] as const,
};

export function useRepositorioMetas(): RepositorioMetas {
  const { motor, almacen, usuarioId } = useSincronizacion();
  return useMemo(
    () =>
      crearRepositorioMetas({
        motor,
        almacen,
        usuarioId,
        clave: () => claveDeDominio('habito'),
        claveHash: () => clavesDerivadas().claveHash,
      }),
    [motor, almacen, usuarioId],
  );
}

/** Lo guardado, sin contar. Al releer solo se abre lo que haya cambiado. */
export function useMetasGuardadas() {
  const repositorio = useRepositorioMetas();
  const { usuarioId } = useSincronizacion();
  const cliente = useQueryClient();
  const queryKey = clavesDeMetas.lista(usuarioId);
  return useQuery({
    queryKey,
    queryFn: () => repositorio.leer(cliente.getQueryData<Lectura<ContenidoMeta>>(queryKey)),
    // Lleva dentro un mapa: compararlo dato a dato costaría más que volver a pintar.
    structuralSharing: false,
  });
}
