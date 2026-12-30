// Puente entre las pantallas y las personas que se acompañan.
//
// Solo sabe de ellas, y no de lo que se tiene con cada una: la agenda pregunta aquí por los
// cumpleaños y los avisos, y si esto preguntara a su vez por la agenda darían vueltas.
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';

import { useSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import type { Lectura } from '@shared/services/contenido/repositorioCifrado';
import { claveDeDominio, clavesDerivadas } from '@shared/services/keys/servicioClaves';

import type { ContenidoPersona, Persona } from '../models/persona';
import {
  crearRepositorioPersonas,
  type RepositorioPersonas,
} from '../repositories/repositorioPersonas';

export const clavesDePersonas = {
  todo: (usuarioId: string) => ['personas', usuarioId] as const,
  lista: (usuarioId: string) => ['personas', usuarioId, 'lista'] as const,
};

export function useRepositorioPersonas(): RepositorioPersonas {
  const { motor, almacen, usuarioId } = useSincronizacion();
  return useMemo(
    () =>
      crearRepositorioPersonas({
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
export function usePersonas() {
  const repositorio = useRepositorioPersonas();
  const { usuarioId } = useSincronizacion();
  const cliente = useQueryClient();
  const queryKey = clavesDePersonas.lista(usuarioId);
  return useQuery({
    queryKey,
    queryFn: () => repositorio.leer(cliente.getQueryData<Lectura<ContenidoPersona>>(queryKey)),
    // Lleva dentro un mapa: compararlo dato a dato costaría más que volver a pintar.
    structuralSharing: false,
  });
}

/** Cómo se llaman, para proponerlos donde se escriba con quién. */
export function useNombresConocidos(): readonly string[] {
  const personas = usePersonas().data?.todos;
  return useMemo(
    () => (personas ?? []).map(({ nombre }) => nombre).sort((a, b) => a.localeCompare(b)),
    [personas],
  );
}

/** Una sola, para quien llega a ella sin pasar por la lista. */
export function useBuscarPersona(): (id: string) => Promise<Persona | null> {
  return useRepositorioPersonas().obtener;
}
