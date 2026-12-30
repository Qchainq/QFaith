// Puente entre las pantallas de Sermones y los casos de uso.
//
// Dos orígenes distintos, a propósito: el sermón viene de PostgREST a través
// del repositorio de Iglesia, y las notas del motor de sincronización. Se
// juntan solo al pintar.
import {
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
  type UseQueryResult,
} from '@tanstack/react-query';
import { useMemo } from 'react';

import { useMisIglesias, useRepositorioIglesia } from '@modules/iglesia/hooks/useIglesia';
import { useSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import type { DesdeFormulario } from '@shared/database/tipos';
import { claveDeDominio, clavesDerivadas } from '@shared/services/keys/servicioClaves';
import type { ConsultaIntentada } from '@shared/errores/fallos';
import type { RepositorioIglesia } from '@shared/services/supabase/repositorioIglesia';

import {
  accionDeClave,
  type AccionSermon,
  type BorradorAccion,
  type BorradorNota,
  type NotaSermon,
  type Sermon,
} from '../models/sermon';
import {
  crearRepositorioSermones,
  type RepositorioSermones,
} from '../repositories/repositorioNotasSermon';
import {
  alternarHecha,
  eliminarAccion,
  eliminarNota,
  guardarAccion,
  guardarNota,
  juntarSermones,
  listarAcciones,
  listarNotas,
  sermonesDe,
} from '../use-cases/gestionSermones';

export const clavesConsulta = {
  notas: (usuarioId: string) => ['sermones', usuarioId, 'notas'] as const,
  acciones: (usuarioId: string) => ['sermones', usuarioId, 'acciones'] as const,
  conAviso: (usuarioId: string) => ['sermones', usuarioId, 'acciones', 'conAviso'] as const,
  publicados: (usuarioId: string, iglesiaId: string) =>
    ['sermones', usuarioId, 'publicados', iglesiaId] as const,
};

export function useRepositorioSermones(): RepositorioSermones {
  const { motor, almacen, usuarioId } = useSincronizacion();

  return useMemo(
    () =>
      crearRepositorioSermones({
        motor,
        almacen,
        usuarioId,
        claveSermon: () => claveDeDominio('notaSermon'),
        claveHash: () => clavesDerivadas().claveHash,
      }),
    [motor, almacen, usuarioId],
  );
}

export function useNotas() {
  const repositorio = useRepositorioSermones();
  const { usuarioId } = useSincronizacion();

  return useQuery({
    queryKey: clavesConsulta.notas(usuarioId),
    queryFn: () => listarNotas(repositorio),
  });
}

/** Una sola nota, para quien llega a ella sin pasar por la lista. */
export function useBuscarNota(): (id: string) => Promise<NotaSermon | null> {
  return useRepositorioSermones().obtenerNota;
}

export function useAcciones() {
  const repositorio = useRepositorioSermones();
  const { usuarioId } = useSincronizacion();

  return useQuery({
    queryKey: clavesConsulta.acciones(usuarioId),
    queryFn: () => listarAcciones(repositorio),
  });
}

/** Las que tienen que avisar, para dejarlas programadas en el teléfono. */
export function useAccionesConAviso() {
  const repositorio = useRepositorioSermones();
  const { usuarioId } = useSincronizacion();

  return useQuery({
    queryKey: clavesConsulta.conAviso(usuarioId),
    queryFn: () => repositorio.listarAccionesConAviso(),
  });
}

/** Una sola acción, por la clave de su formulario. */
export function useBuscarAccion(): (clave: string) => Promise<AccionSermon | null> {
  const { obtenerAccion } = useRepositorioSermones();
  return (clave) => obtenerAccion(accionDeClave(clave));
}

export interface SermonesPublicados extends ConsultaIntentada {
  readonly data: readonly Sermon[];
  readonly isPending: boolean;
}

/**
 * Los que han publicado las iglesias en las que se está. Que falle una no se lleva los
 * de otra: están los que hayan llegado, y se dice que faltan.
 *
 * Sin iglesia no hay sermones institucionales, y eso no es un error: el
 * módulo sigue sirviendo para tomar notas sueltas.
 */
export function useSermonesPublicados(repositorioIglesia?: RepositorioIglesia): SermonesPublicados {
  const repo = useRepositorioIglesia(repositorioIglesia);
  const { usuarioId } = useSincronizacion();
  const activas = (useMisIglesias(repositorioIglesia).data ?? []).filter(
    ({ membresia }) => membresia.estado === 'active',
  );

  return useQueries({
    queries: activas.map(({ iglesia: { id } }) => ({
      queryKey: clavesConsulta.publicados(usuarioId, id),
      queryFn: () => sermonesDe(repo, id),
    })),
    combine: juntarConsultas,
  });
}

/** Fuera del componente: así solo se vuelve a juntar cuando cambia algo. */
function juntarConsultas(
  consultas: readonly UseQueryResult<readonly Sermon[]>[],
): SermonesPublicados {
  const rotas = consultas.filter(({ isLoadingError }) => isLoadingError);
  return {
    data: juntarSermones(consultas.map(({ data }) => data ?? [])),
    isPending: consultas.some(({ isPending }) => isPending),
    isLoadingError: rotas.length > 0,
    error: rotas[0]?.error ?? null,
    refetch: () => Promise.all(rotas.map((consulta) => consulta.refetch())),
  };
}

function useRefrescoDeSermones() {
  const { usuarioId } = useSincronizacion();
  const cliente = useQueryClient();
  return () => {
    void cliente.invalidateQueries({ queryKey: ['sermones', usuarioId] });
  };
}

export function useGuardarNota() {
  const repositorio = useRepositorioSermones();
  const refrescar = useRefrescoDeSermones();

  return useMutation({
    mutationFn: (borrador: DesdeFormulario<BorradorNota>) => guardarNota(repositorio, borrador),
    onSuccess: refrescar,
  });
}

export function useEliminarNota() {
  const repositorio = useRepositorioSermones();
  const refrescar = useRefrescoDeSermones();

  return useMutation({
    mutationFn: (id: string) => eliminarNota(repositorio, id),
    onSuccess: refrescar,
  });
}

export function useGuardarAccion() {
  const repositorio = useRepositorioSermones();
  const refrescar = useRefrescoDeSermones();

  return useMutation({
    mutationFn: (borrador: DesdeFormulario<BorradorAccion>) => guardarAccion(repositorio, borrador),
    onSuccess: refrescar,
  });
}

export function useEliminarAccion() {
  const repositorio = useRepositorioSermones();
  const refrescar = useRefrescoDeSermones();

  return useMutation({
    mutationFn: (id: string) => eliminarAccion(repositorio, id),
    onSuccess: refrescar,
  });
}

export function useAlternarHecha() {
  const repositorio = useRepositorioSermones();
  const refrescar = useRefrescoDeSermones();

  return useMutation({
    mutationFn: (id: string) => alternarHecha(repositorio, id),
    onSuccess: refrescar,
  });
}
