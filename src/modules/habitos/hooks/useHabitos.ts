// Puente entre las pantallas de Hábitos y los casos de uso.
import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo } from 'react';

import { useSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import type { DesdeFormulario } from '@shared/database/tipos';
import { claveDeDominio, clavesDerivadas } from '@shared/services/keys/servicioClaves';

import type { BorradorHabito, Habito } from '../models/habito';
import {
  crearRepositorioHabitos,
  type RepositorioHabitos,
} from '../repositories/repositorioHabitos';
import {
  alternarDia,
  eliminarHabito,
  guardarHabito,
  listarHabitos,
  pausarHabito,
  resumirHabito,
} from '../use-cases/gestionHabitos';

export const clavesConsulta = {
  habitos: (usuarioId: string) => ['habitos', usuarioId, 'lista'] as const,
  /** Con su día: lo que era de hoy, pasada la medianoche es de ayer. */
  resumen: (usuarioId: string, habitoId: string, hoy: string) =>
    ['habitos', usuarioId, 'resumen', habitoId, hoy] as const,
  dias: (usuarioId: string, habitoId: string) => ['habitos', usuarioId, 'dias', habitoId] as const,
};

export function useRepositorioHabitos(): RepositorioHabitos {
  const { motor, almacen, usuarioId } = useSincronizacion();

  return useMemo(
    () =>
      crearRepositorioHabitos({
        motor,
        almacen,
        usuarioId,
        claveHabito: () => claveDeDominio('habito'),
        claveHash: () => clavesDerivadas().claveHash,
      }),
    [motor, almacen, usuarioId],
  );
}

export function useBuscarHabito(): (id: string) => Promise<Habito | null> {
  return useRepositorioHabitos().obtener;
}

export function useHabitos() {
  const repositorio = useRepositorioHabitos();
  const { usuarioId } = useSincronizacion();

  return useQuery({
    queryKey: clavesConsulta.habitos(usuarioId),
    queryFn: () => listarHabitos(repositorio),
  });
}

/** Cómo va cada hábito a día de hoy. Siempre en positivo: días cumplidos, nunca fallados. */
export function useResumenes(habitoIds: readonly string[], hoy: string) {
  const repositorio = useRepositorioHabitos();
  const { usuarioId } = useSincronizacion();

  return useQueries({
    queries: habitoIds.map((habitoId) => ({
      queryKey: clavesConsulta.resumen(usuarioId, habitoId, hoy),
      queryFn: () => resumirHabito(repositorio, { habitoId, hoy }),
    })),
  });
}

/** Todos los días que se ha hecho, del más reciente al más antiguo. */
export function useDiasCumplidos(habitoId: string | null) {
  const repositorio = useRepositorioHabitos();
  const { usuarioId } = useSincronizacion();

  return useQuery({
    queryKey: clavesConsulta.dias(usuarioId, habitoId ?? ''),
    queryFn: () => repositorio.diasCumplidos(habitoId ?? ''),
    enabled: habitoId !== null,
  });
}

/** Lo mismo de varios a la vez. El que falte es que todavía no se sabe. */
export function useCumplidos(habitos: readonly Habito[]): ReadonlyMap<string, readonly string[]> {
  const repositorio = useRepositorioHabitos();
  const { usuarioId } = useSincronizacion();

  // Fuera de cada pintada: con otra función, `useQueries` daría un mapa nuevo siempre.
  const combine = useCallback(
    (consultas: readonly { readonly data: readonly string[] | undefined }[]) =>
      new Map(
        habitos.flatMap(({ id }, i): readonly (readonly [string, readonly string[]])[] => {
          const dias = consultas[i]?.data;
          return dias === undefined ? [] : [[id, dias]];
        }),
      ),
    [habitos],
  );
  return useQueries({
    queries: habitos.map(({ id }) => ({
      queryKey: clavesConsulta.dias(usuarioId, id),
      queryFn: () => repositorio.diasCumplidos(id),
    })),
    combine,
  });
}

function useRefresco() {
  const { usuarioId } = useSincronizacion();
  const cliente = useQueryClient();
  return () => {
    void cliente.invalidateQueries({ queryKey: ['habitos', usuarioId] });
  };
}

export function useGuardarHabito() {
  const repositorio = useRepositorioHabitos();
  const refrescar = useRefresco();

  return useMutation({
    mutationFn: (borrador: DesdeFormulario<BorradorHabito>) => guardarHabito(repositorio, borrador),
    onSuccess: refrescar,
  });
}

export function usePausarHabito() {
  const repositorio = useRepositorioHabitos();
  const refrescar = useRefresco();

  return useMutation({
    mutationFn: (habito: Habito) => pausarHabito(repositorio, habito),
    onSuccess: refrescar,
  });
}

export function useAlternarDia() {
  const repositorio = useRepositorioHabitos();
  const refrescar = useRefresco();

  return useMutation({
    // De uno en uno: dos toques seguidos al mismo día leerían los dos «sin hacer».
    scope: { id: 'habitos.dias' },
    mutationFn: (cual: { readonly habitoId: string; readonly fecha?: string }) =>
      alternarDia(repositorio, cual),
    onSuccess: refrescar,
  });
}

export function useEliminarHabito() {
  const repositorio = useRepositorioHabitos();
  const refrescar = useRefresco();

  return useMutation({
    mutationFn: (id: string) => eliminarHabito(repositorio, id),
    onSuccess: refrescar,
  });
}
