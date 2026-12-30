// Puente entre las pantallas de Iglesia y los casos de uso.
import {
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
  type UseQueryResult,
} from '@tanstack/react-query';
import { useEffect, useMemo } from 'react';

import { tokenAcceso } from '@shared/services/auth/servicioAutenticacion';
import { crearClienteRest } from '@shared/services/supabase/rest';
import {
  crearRepositorioIglesia,
  type RepositorioIglesia,
} from '@shared/services/supabase/repositorioIglesia';
import { configuracion } from '@shared/constants/configuracion';
import { useEstadoSesion } from '@shared/state/estadoSesion';
import { cargaFallida, type CargaFallida } from '@shared/errores/fallos';

import type { Evento } from '../models/iglesia';
import type { EventosDeUna } from '../repositories/repositorioEventosGuardados';
import {
  buscarIglesia,
  eventosDe,
  gruposDe,
  hacerEnLaIglesia,
  misIglesias,
  misMentorias,
  quienesLaLlevan,
  quienesPuedenAcompanar,
  solicitudesPara,
  type AccionDeIglesia,
  type IglesiaConRol,
} from '../use-cases/gestionIglesia';
import { useEventosGuardados } from './useEventosGuardados';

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
  quienesLaLlevan: (usuarioId: string, iglesiaId: string) =>
    ['iglesia', usuarioId, 'quienesLaLlevan', iglesiaId] as const,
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

const esperaRespuesta = (mias: readonly IglesiaConRol[] | undefined): boolean =>
  mias?.some(({ membresia }) => membresia.estado === 'pending') === true;

export function useMisIglesias(
  repositorio?: RepositorioIglesia,
  /** Se está mirando si contestan. En los demás sitios basta con lo que haya. */
  aLaEspera = false,
) {
  const repo = useRepositorioIglesia(repositorio);
  const usuarioId = useUsuarioId();

  return useQuery({
    queryKey: clavesConsulta.mias(usuarioId),
    queryFn: () => misIglesias(repo, usuarioId),
    // Quien ha pedido entrar abre la pantalla para ver si ya está dentro, y con lo de hace un
    // minuto pensaría que no.
    refetchOnMount: ({ state }) => (esperaRespuesta(state.data) ? 'always' : true),
    refetchInterval: ({ state }) =>
      aLaEspera && esperaRespuesta(state.data) ? configuracion.iglesia.esperandoMs : false,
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

/**
 * Los de todas las iglesias en las que se está. De la que no conteste salen los de la última
 * vez, y se dice que faltan por poner al día.
 */
export function useEventosDeMisIglesias(repositorio?: RepositorioIglesia): {
  readonly eventos: readonly Evento[];
  readonly sinCargar: CargaFallida | null;
  /** Todavía no ha contestado alguna: puede faltar uno. */
  readonly buscando: boolean;
} {
  const repo = useRepositorioIglesia(repositorio);
  const usuarioId = useUsuarioId();
  const mias = useMisIglesias(repositorio);
  /** `null` mientras no se sepa en cuáles se está. */
  const activas = useMemo(
    () =>
      mias.data
        ?.filter(({ membresia }) => membresia.estado === 'active')
        .map(({ iglesia }) => iglesia.id) ?? null,
    [mias.data],
  );
  const { deCadaUna, sinCargar, faltaAlguna } = useQueries({
    queries: (activas ?? []).map((id) => ({
      queryKey: clavesConsulta.eventos(usuarioId, id),
      queryFn: () => eventosDe(repo, { iglesiaId: id, usuarioId }),
    })),
    combine: juntarEventos,
  });

  const { ultimos, recordar } = useEventosGuardados();
  // Con lo de antes en la que no conteste: recordar solo lo que ha llegado se lo llevaría.
  const sabido = useMemo(
    () =>
      ultimos === undefined || activas === null
        ? null
        : activas.map((iglesiaId, posicion): EventosDeUna => ({
            iglesiaId,
            eventos: deCadaUna[posicion] ?? deLaUltimaVez(ultimos, iglesiaId),
          })),
    [activas, deCadaUna, ultimos],
  );
  useEffect(() => {
    if (sabido !== null) recordar(sabido);
  }, [recordar, sabido]);

  const vistos = sabido ?? ultimos;
  const eventos = useMemo(() => {
    const todos = (vistos ?? []).flatMap((una) => una.eventos);
    return todos.length === 0 ? NINGUNO : todos;
  }, [vistos]);
  // Sin saber si se está en alguna no se dice que falten: a quien no tiene iglesia le
  // hablaría de la suya cada vez que se queda sin red.
  const sinSaberCuales = (ultimos ?? []).length === 0 ? null : cargaFallida(mias);
  return {
    eventos,
    sinCargar: sinSaberCuales ?? sinCargar,
    buscando: ultimos === undefined || mias.isPending || faltaAlguna,
  };
}

const deLaUltimaVez = (
  ultimos: readonly EventosDeUna[] | null,
  iglesiaId: string,
): readonly Evento[] => ultimos?.find((una) => una.iglesiaId === iglesiaId)?.eventos ?? NINGUNO;

/** Fuera del componente: así solo se vuelve a juntar cuando cambia algo. */
const juntarEventos = (consultas: readonly UseQueryResult<readonly Evento[]>[]) => ({
  /** En el orden en que se pidieron. Falta la que no ha llegado. */
  deCadaUna: consultas.map(({ data }) => data),
  sinCargar: cargaFallida(...consultas),
  faltaAlguna: consultas.some(({ isPending }) => isPending),
});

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

export function useQuienesLaLlevan(iglesiaId: string | null, repositorio?: RepositorioIglesia) {
  const repo = useRepositorioIglesia(repositorio);
  const usuarioId = useUsuarioId();

  return useQuery({
    queryKey: clavesConsulta.quienesLaLlevan(usuarioId, iglesiaId ?? 'ninguna'),
    queryFn: () => (iglesiaId === null ? [] : quienesLaLlevan(repo, iglesiaId)),
  });
}

export function useSolicitudes(repositorio?: RepositorioIglesia) {
  const repo = useRepositorioIglesia(repositorio);
  const usuarioId = useUsuarioId();

  return useQuery({
    queryKey: clavesConsulta.solicitudes(usuarioId),
    queryFn: () => solicitudesPara(repo, usuarioId),
    // Hay alguien esperando al otro lado.
    refetchOnMount: 'always',
    refetchInterval: configuracion.sincronizacion.intervaloMs,
  });
}

/**
 * Cuántas personas esperan que se les conteste, para decirlo fuera de la iglesia. Si no se
 * puede saber no se dice: es un aviso, y no una lista.
 *
 * Se mira al llegar y no cada poco, que Inicio está siempre montado. A quien no está en
 * ninguna iglesia no se le pregunta nada.
 */
export function useCuantasEsperan(repositorio?: RepositorioIglesia): number {
  const repo = useRepositorioIglesia(repositorio);
  const usuarioId = useUsuarioId();
  const mias = useMisIglesias(repositorio);
  const dentro = mias.data?.some(({ membresia }) => membresia.estado === 'active') === true;
  const { data } = useQuery({
    queryKey: clavesConsulta.solicitudes(usuarioId),
    queryFn: () => solicitudesPara(repo, usuarioId),
    enabled: dentro,
  });
  return dentro ? (data?.length ?? 0) : 0;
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
