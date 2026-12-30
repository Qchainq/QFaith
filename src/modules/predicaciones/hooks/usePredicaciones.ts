// Puente entre las pantallas y lo que se prepara para predicar o enseñar.
//
// Solo sabe de ello. La agenda pregunta aquí qué día cae cada cosa.
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';

import { useSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import type { Lectura } from '@shared/services/contenido/repositorioCifrado';
import { claveDeDominio, clavesDerivadas } from '@shared/services/keys/servicioClaves';

import type { ContenidoPredicacion, Predicacion } from '../models/predicacion';
import {
  crearRepositorioPredicaciones,
  type RepositorioPredicaciones,
} from '../repositories/repositorioPredicaciones';

export const clavesDePredicaciones = {
  todo: (usuarioId: string) => ['predicaciones', usuarioId] as const,
  lista: (usuarioId: string) => ['predicaciones', usuarioId, 'lista'] as const,
};

export function useRepositorioPredicaciones(): RepositorioPredicaciones {
  const { motor, almacen, usuarioId } = useSincronizacion();
  return useMemo(
    () =>
      crearRepositorioPredicaciones({
        motor,
        almacen,
        usuarioId,
        clave: () => claveDeDominio('agenda'),
        claveHash: () => clavesDerivadas().claveHash,
      }),
    [motor, almacen, usuarioId],
  );
}

/** Todas. Al releer solo se abre lo que haya cambiado. */
export function usePredicaciones() {
  const repositorio = useRepositorioPredicaciones();
  const { usuarioId } = useSincronizacion();
  const cliente = useQueryClient();
  const queryKey = clavesDePredicaciones.lista(usuarioId);
  return useQuery({
    queryKey,
    queryFn: () => repositorio.leer(cliente.getQueryData<Lectura<ContenidoPredicacion>>(queryKey)),
    // Lleva dentro un mapa: compararlo dato a dato costaría más que volver a pintar.
    structuralSharing: false,
  });
}

/** Una sola, para quien llega a ella sin pasar por la lista. */
export function useBuscarPredicacion(): (id: string) => Promise<Predicacion | null> {
  return useRepositorioPredicaciones().obtener;
}
