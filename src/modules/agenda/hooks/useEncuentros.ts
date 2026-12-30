// Puente entre las pantallas y los encuentros.
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';

import { useSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import type { Lectura } from '@shared/services/contenido/repositorioCifrado';
import { claveDeDominio, clavesDerivadas } from '@shared/services/keys/servicioClaves';

import type { ContenidoEncuentro, Encuentro } from '../models/encuentro';
import {
  crearRepositorioEncuentros,
  type RepositorioEncuentros,
} from '../repositories/repositorioEncuentros';

export const clavesDeEncuentros = {
  todo: (usuarioId: string) => ['encuentros', usuarioId] as const,
  lista: (usuarioId: string) => ['encuentros', usuarioId, 'lista'] as const,
};

export function useRepositorioEncuentros(): RepositorioEncuentros {
  const { motor, almacen, usuarioId } = useSincronizacion();
  return useMemo(
    () =>
      crearRepositorioEncuentros({
        motor,
        almacen,
        usuarioId,
        clave: () => claveDeDominio('agenda'),
        claveHash: () => clavesDerivadas().claveHash,
      }),
    [motor, almacen, usuarioId],
  );
}

/** Todos. Al releer solo se abre lo que haya cambiado. */
export function useEncuentros() {
  const repositorio = useRepositorioEncuentros();
  const { usuarioId } = useSincronizacion();
  const cliente = useQueryClient();
  const queryKey = clavesDeEncuentros.lista(usuarioId);
  return useQuery({
    queryKey,
    queryFn: () => repositorio.leer(cliente.getQueryData<Lectura<ContenidoEncuentro>>(queryKey)),
    // Lleva dentro un mapa: compararlo dato a dato costaría más que volver a pintar.
    structuralSharing: false,
  });
}

/** Uno solo, para quien llega a él sin pasar por su cita. */
export function useBuscarEncuentro(): (id: string) => Promise<Encuentro | null> {
  return useRepositorioEncuentros().obtener;
}
