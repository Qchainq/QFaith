// Puente entre las pantallas del Memorial y los casos de uso.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';

import { useSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import type { DesdeFormulario } from '@shared/database/tipos';
import { claveDeDominio, clavesDerivadas } from '@shared/services/keys/servicioClaves';

import type { BorradorMemorial, Memorial } from '../models/memorial';
import {
  crearRepositorioMemorial,
  type RepositorioMemorial,
} from '../repositories/repositorioMemorial';
import {
  alternarFavorito,
  eliminarMemorial,
  guardarMemorial,
  listarMemoriales,
} from '../use-cases/gestionMemoriales';

export const clavesConsulta = {
  memoriales: (usuarioId: string) => ['memorial', usuarioId, 'lista'] as const,
};

export function useRepositorioMemorial(): RepositorioMemorial {
  const { motor, almacen, usuarioId } = useSincronizacion();

  return useMemo(
    () =>
      crearRepositorioMemorial({
        motor,
        almacen,
        usuarioId,
        claveMemorial: () => claveDeDominio('memorial'),
        claveHash: () => clavesDerivadas().claveHash,
      }),
    [motor, almacen, usuarioId],
  );
}

export function useMemoriales() {
  const repositorio = useRepositorioMemorial();
  const { usuarioId } = useSincronizacion();

  return useQuery({
    queryKey: clavesConsulta.memoriales(usuarioId),
    queryFn: () => listarMemoriales(repositorio),
  });
}

/** El memorial que ya nació de una oración, o `null` si todavía no hay ninguno. */
export function useMemorialDePeticion(peticionId: string) {
  const repositorio = useRepositorioMemorial();
  const { usuarioId } = useSincronizacion();

  return useQuery({
    queryKey: clavesConsulta.memoriales(usuarioId),
    queryFn: () => listarMemoriales(repositorio),
    select: ({ memoriales }) =>
      memoriales.find((memorial) => memorial.peticionId === peticionId) ?? null,
  });
}

/** Cuántos nacieron de una oración respondida. */
export function useCuantosDePeticiones() {
  const repositorio = useRepositorioMemorial();
  const { usuarioId } = useSincronizacion();

  return useQuery({
    queryKey: clavesConsulta.memoriales(usuarioId),
    queryFn: () => listarMemoriales(repositorio),
    select: ({ memoriales }) =>
      memoriales.filter((memorial) => memorial.peticionId !== null).length,
  });
}

/** Uno solo, para quien llega a él sin pasar por la lista. */
export function useBuscarMemorial(): (id: string) => Promise<Memorial | null> {
  return useRepositorioMemorial().obtener;
}

/**
 * El recuerdo que se guardó desde otro sitio —una meta cumplida, un plan terminado—, si sigue
 * ahí. `null` si no hay ninguno, o se eliminó: entonces se puede guardar otro.
 */
export function useRecuerdo(id: string | null): Memorial | null {
  const { usuarioId } = useSincronizacion();
  const buscar = useBuscarMemorial();
  const { data } = useQuery({
    queryKey: ['memorial', usuarioId, 'recuerdo', id],
    queryFn: () => (id === null ? null : buscar(id)),
    enabled: id !== null,
    // Al volver del Memorial puede haber cambiado, y al cerrar no queda abierto.
    staleTime: 0,
    gcTime: 0,
  });
  return data ?? null;
}

function useRefrescoDeMemorial() {
  const { usuarioId } = useSincronizacion();
  const cliente = useQueryClient();
  return () => {
    void cliente.invalidateQueries({ queryKey: ['memorial', usuarioId] });
  };
}

export function useGuardarMemorial() {
  const repositorio = useRepositorioMemorial();
  const refrescar = useRefrescoDeMemorial();

  return useMutation({
    mutationFn: (borrador: DesdeFormulario<BorradorMemorial>) =>
      guardarMemorial(repositorio, borrador),
    onSuccess: refrescar,
  });
}

export function useAlternarFavorito() {
  const repositorio = useRepositorioMemorial();
  const refrescar = useRefrescoDeMemorial();

  return useMutation({
    mutationFn: (id: string) => alternarFavorito(repositorio, id),
    onSuccess: refrescar,
  });
}

export function useEliminarMemorial() {
  const repositorio = useRepositorioMemorial();
  const refrescar = useRefrescoDeMemorial();

  return useMutation({
    mutationFn: (id: string) => eliminarMemorial(repositorio, id),
    onSuccess: refrescar,
  });
}
