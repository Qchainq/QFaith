// Puente entre las pantallas de organizar y sus casos de uso.
//
// Todo cuelga de la clave de Iglesia: lo que cambia quien organiza lo ve también él como
// miembro, y se vuelve a preguntar a la vez.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';

import { tokenAcceso } from '@shared/services/auth/servicioAutenticacion';
import type { RepositorioIglesia } from '@shared/services/supabase/repositorioIglesia';
import {
  crearRepositorioOrganizarIglesia,
  type QuienViene,
  type RepositorioOrganizarIglesia,
} from '@shared/services/supabase/repositorioOrganizarIglesia';
import { crearClienteRest } from '@shared/services/supabase/rest';

import type { FormularioIglesiaNueva, QuienOrganiza } from '../models/organizar';
import { paisDeEsteTelefono, zonaDeEsteTelefono } from '../services/esteTelefono';
import { crearIglesia } from '../use-cases/crearIglesia';
import { cambiarElCodigo } from '../use-cases/datosDeIglesia';
import type { IglesiaConRol } from '../use-cases/gestionIglesia';
import { hacerAlOrganizar, type AccionDeOrganizar } from '../use-cases/organizarIglesia';
import { clavesConsulta, useGrupos, useUsuarioId } from './useIglesia';

export const clavesDeOrganizar = {
  /** Aparte: que cambie algo en la iglesia no cambia lo que sabe hacer el servidor. */
  disponible: (usuarioId: string) => ['sePuedeOrganizar', usuarioId] as const,
  una: (usuarioId: string, que: string, id: string) =>
    [...clavesConsulta.todo(usuarioId), 'organizar', que, id] as const,
};

export function useRepositorioOrganizar(
  repositorio?: RepositorioOrganizarIglesia,
): RepositorioOrganizarIglesia {
  const usuarioId = useUsuarioId();
  return useMemo(
    () =>
      repositorio ??
      crearRepositorioOrganizarIglesia(
        crearClienteRest({ proveerToken: async () => tokenAcceso(usuarioId) }),
      ),
    [repositorio, usuarioId],
  );
}

/**
 * Si el servidor ya sabe organizar iglesias. Mientras no conteste no se sabe, y no se dice que
 * no: sin conexión falla lo que se pida, y eso ya se cuenta.
 */
export function useSePuedeOrganizar(repositorio?: RepositorioOrganizarIglesia) {
  const repo = useRepositorioOrganizar(repositorio);
  const usuarioId = useUsuarioId();
  return useQuery({
    queryKey: clavesDeOrganizar.disponible(usuarioId),
    queryFn: () => repo.disponible(),
  });
}

/** Lo que se lee de una iglesia, de un grupo o de un evento. Sin `id` no se pregunta. */
function useLectura<T>(
  que: string,
  id: string | null,
  leer: (repositorio: RepositorioOrganizarIglesia, id: string) => Promise<T>,
  repositorio: RepositorioOrganizarIglesia | undefined,
) {
  const repo = useRepositorioOrganizar(repositorio);
  const usuarioId = useUsuarioId();
  return useQuery({
    queryKey: clavesDeOrganizar.una(usuarioId, que, id ?? 'ninguna'),
    queryFn: () => leer(repo, id ?? ''),
    enabled: id !== null,
  });
}

type Repositorio = RepositorioOrganizarIglesia | undefined;

/** `null` si ya no se está en ella. */
export const useFichaDeIglesia = (iglesiaId: string | null, repositorio?: Repositorio) =>
  useLectura('ficha', iglesiaId, (repo, id) => repo.iglesia(id), repositorio);

export const usePersonasDeIglesia = (iglesiaId: string | null, repositorio?: Repositorio) =>
  useLectura('personas', iglesiaId, (repo, id) => repo.personas(id), repositorio);

export const useGruposDeIglesia = (iglesiaId: string | null, repositorio?: Repositorio) =>
  useLectura('grupos', iglesiaId, (repo, id) => repo.grupos(id), repositorio);

export const usePersonasDelGrupo = (grupoId: string | null, repositorio?: Repositorio) =>
  useLectura('delGrupo', grupoId, (repo, id) => repo.personasDelGrupo(id), repositorio);

export const useEventosQueSeOrganizan = (iglesiaId: string | null, repositorio?: Repositorio) =>
  useLectura('eventos', iglesiaId, (repo, id) => repo.eventos(id), repositorio);

export const useCuantosVienen = (iglesiaId: string | null, repositorio?: Repositorio) =>
  useLectura('cuantos', iglesiaId, (repo, id) => repo.cuantosVienen(id), repositorio);

export const useQuienViene = (eventoId: string | null, repositorio?: Repositorio) =>
  useLectura('quienViene', eventoId, (repo, id) => repo.quienViene(id), repositorio);

/** Con qué encargo se está en una iglesia, y qué grupos se llevan. `null` si no se está. */
export function useQuienOrganiza(
  suya: IglesiaConRol | undefined,
  repositorio?: RepositorioIglesia,
): QuienOrganiza | null {
  const usuarioId = useUsuarioId();
  const dentro = suya?.membresia.estado === 'active' ? suya : undefined;
  const grupos = useGrupos(dentro?.iglesia.id ?? null, repositorio).data;
  return useMemo(
    () =>
      dentro === undefined
        ? null
        : {
            usuarioId,
            encargo: dentro.membresia.rol,
            llevaGrupos: (grupos ?? [])
              .filter(({ quienLoLleva }) => quienLoLleva?.usuarioId === usuarioId)
              .map(({ id }) => id),
          },
    [dentro, grupos, usuarioId],
  );
}

/** Vuelve a preguntar todo lo de la iglesia. */
function useRefrescar(): () => Promise<void> {
  const usuarioId = useUsuarioId();
  const cliente = useQueryClient();
  return () => cliente.invalidateQueries({ queryKey: clavesConsulta.todo(usuarioId) });
}

export function useAccionDeOrganizar(repositorio?: Repositorio) {
  const repo = useRepositorioOrganizar(repositorio);
  const refrescar = useRefrescar();
  return useMutation({
    mutationFn: (accion: AccionDeOrganizar) => hacerAlOrganizar(repo, accion),
    // También si falla: lo normal es que lo que se veía ya no fuera así. Se espera a tenerlo:
    // al cerrar un formulario, la lista ya lo trae.
    onSettled: () => refrescar(),
  });
}

/** Marcar quién vino. Se ve al tocarlo: con la sala llena no se espera a la red. */
export function useMarcarAsistencia(eventoId: string, repositorio?: Repositorio) {
  const repo = useRepositorioOrganizar(repositorio);
  const refrescar = useRefrescar();
  const usuarioId = useUsuarioId();
  const cliente = useQueryClient();
  const clave = clavesDeOrganizar.una(usuarioId, 'quienViene', eventoId);
  return useMutation({
    mutationFn: (marca: { readonly usuarioId: string; readonly vino: boolean }) =>
      hacerAlOrganizar(repo, { hacer: 'marcarAsistencia', eventoId, ...marca }),
    // Una detrás de otra: marcar y desmarcar a la vez podría acabar al revés.
    scope: { id: `asistencia-${eventoId}` },
    onMutate: async ({ usuarioId: quien, vino }) => {
      await cliente.cancelQueries({ queryKey: clave });
      cliente.setQueryData<readonly QuienViene[]>(clave, (antes) =>
        antes?.map((una) => (una.usuarioId === quien ? { ...una, vino } : una)),
      );
    },
    // Si falla se vuelve a preguntar, y queda como esté de verdad.
    onSettled: () => {
      if (cliente.isMutating({ mutationKey: ['asistencia', eventoId] }) <= 1) void refrescar();
    },
    mutationKey: ['asistencia', eventoId],
  });
}

export function useCrearIglesia(repositorio?: Repositorio) {
  const repo = useRepositorioOrganizar(repositorio);
  const refrescar = useRefrescar();
  const usuarioId = useUsuarioId();
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: ({
      escrito,
      alProbar,
    }: {
      readonly escrito: FormularioIglesiaNueva;
      readonly alProbar: (codigo: string) => void;
    }) =>
      crearIglesia(
        repo,
        escrito,
        { zona: zonaDeEsteTelefono(), pais: paisDeEsteTelefono() },
        alProbar,
      ),
    onSettled: async () => {
      // Se espera a que esté entre las propias: es a ella a donde se va ahora.
      await cliente.invalidateQueries({ queryKey: clavesConsulta.mias(usuarioId) });
      void refrescar();
    },
  });
}

export function useCambiarCodigo(repositorio?: Repositorio) {
  const repo = useRepositorioOrganizar(repositorio);
  const refrescar = useRefrescar();
  return useMutation({
    mutationFn: ({ iglesiaId, codigo }: { readonly iglesiaId: string; readonly codigo: string }) =>
      cambiarElCodigo(repo, iglesiaId, codigo),
    onSettled: () => void refrescar(),
  });
}
