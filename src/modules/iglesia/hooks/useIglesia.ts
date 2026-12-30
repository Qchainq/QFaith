// Puente entre las pantallas de Iglesia y los casos de uso.
import {
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
  type UseQueryResult,
} from '@tanstack/react-query';
import { useMemo } from 'react';

import { tokenAcceso } from '@shared/services/auth/servicioAutenticacion';
import { crearClienteRest } from '@shared/services/supabase/rest';
import {
  crearRepositorioIglesia,
  type RepositorioIglesia,
} from '@shared/services/supabase/repositorioIglesia';
import { useEstadoSesion } from '@shared/state/estadoSesion';
import { cargaFallida, type CargaFallida } from '@shared/errores/fallos';

import type { Evento } from '../models/iglesia';
import {
  buscarIglesia,
  eventosDe,
  gruposDe,
  hacerEnLaIglesia,
  misIglesias,
  misMentorias,
  quienesPuedenAcompanar,
  solicitudesPara,
  type AccionDeIglesia,
} from '../use-cases/gestionIglesia';

export const clavesConsulta = {
  /** Todo lo de Iglesia. Lo que se comparte cuelga también de aquí. */
  todo: (usuarioId: string) => ['iglesia', usuarioId] as const,
  mias: (usuarioId: string) => ['iglesia', usuarioId, 'mias'] as const,
  grupos: (usuarioId: string, iglesiaId: string) =>
    ['iglesia', usuarioId, 'grupos', iglesiaId] as const,
  eventos: (usuarioId: string, iglesiaId: string) =>
    ['iglesia', usuarioId, 'eventos', iglesiaId] as const,
  mentorias: (usuarioId: string) => ['iglesia', usuarioId, 'mentorias'] as const,
  acompanantes: (usuarioId: string, iglesiaId: string) =>
    ['iglesia', usuarioId, 'acompanantes', iglesiaId] as const,
  solicitudes: (usuarioId: string) => ['iglesia', usuarioId, 'solicitudes'] as const,
};

export function useRepositorioIglesia(repositorio?: RepositorioIglesia): RepositorioIglesia {
  const usuarioId = useUsuarioId();
  return useMemo(
    () =>
      repositorio ??
      crearRepositorioIglesia(
        crearClienteRest({ proveerToken: async () => tokenAcceso(usuarioId) }),
      ),
    [repositorio, usuarioId],
  );
}

export function useUsuarioId(): string {
  const usuario = useEstadoSesion((estado) => estado.usuario);
  if (usuario === null) throw new Error('useIglesia sin sesión abierta');
  return usuario.id;
}

export function useMisIglesias(repositorio?: RepositorioIglesia) {
  const repo = useRepositorioIglesia(repositorio);
  const usuarioId = useUsuarioId();

  return useQuery({
    queryKey: clavesConsulta.mias(usuarioId),
    queryFn: () => misIglesias(repo, usuarioId),
  });
}

export function useGrupos(iglesiaId: string | null, repositorio?: RepositorioIglesia) {
  const repo = useRepositorioIglesia(repositorio);
  const usuarioId = useUsuarioId();

  return useQuery({
    queryKey: clavesConsulta.grupos(usuarioId, iglesiaId ?? 'ninguna'),
    queryFn: () => (iglesiaId === null ? [] : gruposDe(repo, { iglesiaId, usuarioId })),
  });
}

export function useEventos(iglesiaId: string | null, repositorio?: RepositorioIglesia) {
  const repo = useRepositorioIglesia(repositorio);
  const usuarioId = useUsuarioId();

  return useQuery({
    queryKey: clavesConsulta.eventos(usuarioId, iglesiaId ?? 'ninguna'),
    queryFn: () => (iglesiaId === null ? [] : eventosDe(repo, { iglesiaId, usuarioId })),
  });
}

const NINGUNO: readonly Evento[] = [];

/** Los de todas las iglesias en las que se está. Que falle una no se lleva los de otra. */
export function useEventosDeMisIglesias(repositorio?: RepositorioIglesia): {
  readonly eventos: readonly Evento[];
  readonly sinCargar: CargaFallida | null;
} {
  const repo = useRepositorioIglesia(repositorio);
  const usuarioId = useUsuarioId();
  const activas = (useMisIglesias(repositorio).data ?? []).filter(
    ({ membresia }) => membresia.estado === 'active',
  );
  return useQueries({
    queries: activas.map(({ iglesia: { id } }) => ({
      queryKey: clavesConsulta.eventos(usuarioId, id),
      queryFn: () => eventosDe(repo, { iglesiaId: id, usuarioId }),
    })),
    combine: juntarEventos,
  });
}

/** Fuera del componente: así solo se vuelve a juntar cuando cambia algo. */
function juntarEventos(consultas: readonly UseQueryResult<readonly Evento[]>[]) {
  const eventos = consultas.flatMap(({ data }) => data ?? NINGUNO);
  return {
    eventos: eventos.length === 0 ? NINGUNO : eventos,
    sinCargar: cargaFallida(...consultas),
  };
}

export function useMentorias(repositorio?: RepositorioIglesia) {
  const repo = useRepositorioIglesia(repositorio);
  const usuarioId = useUsuarioId();

  return useQuery({
    queryKey: clavesConsulta.mentorias(usuarioId),
    queryFn: () => misMentorias(repo, usuarioId),
  });
}

/** A quién se le puede pedir que acompañe. Solo se pregunta cuando se va a elegir. */
export function useAcompanantes(
  iglesiaId: string | null,
  eligiendo: boolean,
  repositorio?: RepositorioIglesia,
) {
  const repo = useRepositorioIglesia(repositorio);
  const usuarioId = useUsuarioId();

  return useQuery({
    queryKey: clavesConsulta.acompanantes(usuarioId, iglesiaId ?? 'ninguna'),
    queryFn: () =>
      iglesiaId === null ? [] : quienesPuedenAcompanar(repo, { iglesiaId, usuarioId }),
    enabled: eligiendo && iglesiaId !== null,
  });
}

export function useSolicitudes(repositorio?: RepositorioIglesia) {
  const repo = useRepositorioIglesia(repositorio);
  const usuarioId = useUsuarioId();

  return useQuery({
    queryKey: clavesConsulta.solicitudes(usuarioId),
    queryFn: () => solicitudesPara(repo, usuarioId),
  });
}

export function useBuscarIglesia(repositorio?: RepositorioIglesia) {
  const repo = useRepositorioIglesia(repositorio);
  return useMutation({ mutationFn: (codigo: string) => buscarIglesia(repo, codigo) });
}

export function useAccionDeIglesia(repositorio?: RepositorioIglesia) {
  const repo = useRepositorioIglesia(repositorio);
  const usuarioId = useUsuarioId();
  const cliente = useQueryClient();

  return useMutation({
    mutationFn: (accion: AccionDeIglesia) => hacerEnLaIglesia(repo, usuarioId, accion),
    // También si falla: lo normal es que lo que se veía ya no fuera así.
    onSettled: () => {
      void cliente.invalidateQueries({ queryKey: clavesConsulta.todo(usuarioId) });
    },
  });
}
