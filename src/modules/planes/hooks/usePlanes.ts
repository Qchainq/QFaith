// Puente entre las pantallas de planes y los dos repositorios.
//
// El módulo tiene dos fuentes con vidas distintas y conviene que la caché lo
// refleje: el catálogo cambia cuando QFaith publica algo, y el seguimiento
// cambia cada vez que alguien lee un día. Mezclarlos en una sola clave haría
// que marcar un día recargara el catálogo entero.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';

import { useSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import { configuracion } from '@shared/constants/configuracion';
import { claveDeDominio, clavesDerivadas } from '@shared/services/keys/servicioClaves';
import { tokenAcceso } from '@shared/services/auth/servicioAutenticacion';
import { crearClienteRest } from '@shared/services/supabase/rest';

import {
  crearRepositorioCatalogoPlanes,
  type RepositorioCatalogoPlanes,
} from '../repositories/repositorioCatalogoPlanes';
import {
  crearRepositorioPlanesGuardados,
  type RepositorioPlanesGuardados,
} from '../repositories/repositorioPlanesGuardados';
import {
  crearRepositorioSeguimiento,
  type RepositorioSeguimiento,
} from '../repositories/repositorioSeguimiento';
import { traerPlanes } from '../use-cases/traerPlanes';

export const clavesConsulta = {
  catalogo: (idioma: string) => ['planes', 'catalogo', idioma] as const,
  primerosDias: (planIds: readonly string[]) =>
    ['planes', 'catalogo', 'primerosDias', planIds] as const,
  inscripciones: (usuarioId: string) => ['planes', 'mios', usuarioId] as const,
  progreso: (usuarioId: string, inscripcionId: string) =>
    ['planes', 'mios', usuarioId, inscripcionId] as const,
  leidos: (usuarioId: string) => ['planes', 'mios', usuarioId, 'leidos'] as const,
  guardados: (usuarioId: string) => ['planes', 'guardados', usuarioId] as const,
  descarga: (usuarioId: string, ids: readonly string[]) =>
    ['planes', 'descarga', usuarioId, ids] as const,
};

export function useCatalogoPlanes(): RepositorioCatalogoPlanes {
  return useMemo(
    () => crearRepositorioCatalogoPlanes(crearClienteRest({ proveerToken: tokenAcceso })),
    [],
  );
}

export function useRepositorioSeguimiento(): RepositorioSeguimiento {
  const { motor, almacen, usuarioId } = useSincronizacion();

  return useMemo(
    () =>
      crearRepositorioSeguimiento({
        motor,
        almacen,
        usuarioId,
        clavePlanes: () => claveDeDominio('planes'),
        claveHash: () => clavesDerivadas().claveHash,
      }),
    [motor, almacen, usuarioId],
  );
}

export function usePlanesDisponibles(idioma: string) {
  const catalogo = useCatalogoPlanes();

  return useQuery({
    queryKey: clavesConsulta.catalogo(idioma),
    queryFn: () => catalogo.planes(idioma),
    // El catálogo cambia cuando QFaith publica algo, no mientras alguien lo
    // mira. Volver a pedirlo en cada vuelta gastaría datos para nada.
    staleTime: 15 * 60 * 1000,
  });
}

/** Los que se enseñan de un plan antes de empezarlo. */
const DE_MUESTRA = 2;

/** Cómo empiezan los planes que todavía no se siguen. Si no llega, se enseñan sin ello. */
export function usePrimerosDias(planIds: readonly string[]) {
  const catalogo = useCatalogoPlanes();

  return useQuery({
    queryKey: clavesConsulta.primerosDias(planIds),
    queryFn: () => catalogo.primerosDias(planIds, DE_MUESTRA),
    enabled: planIds.length > 0,
    staleTime: 15 * 60 * 1000,
  });
}

export function useMisPlanes() {
  const repositorio = useRepositorioSeguimiento();
  const { usuarioId } = useSincronizacion();

  return useQuery({
    queryKey: clavesConsulta.inscripciones(usuarioId),
    queryFn: () => repositorio.inscripciones(),
  });
}

function useRepositorioGuardados(): RepositorioPlanesGuardados {
  const { almacen, usuarioId } = useSincronizacion();

  return useMemo(
    () =>
      crearRepositorioPlanesGuardados({
        almacen,
        usuarioId,
        clavePlanes: () => claveDeDominio('planes'),
        claveHash: () => clavesDerivadas().claveHash,
      }),
    [almacen, usuarioId],
  );
}

/** Los planes que ya están en el teléfono, con todos sus días. */
export function usePlanesGuardados() {
  const guardados = useRepositorioGuardados();
  const { usuarioId } = useSincronizacion();

  return useQuery({
    queryKey: clavesConsulta.guardados(usuarioId),
    queryFn: () => guardados.listar(),
  });
}

/**
 * Baja al teléfono los planes que se siguen y aún no están en él.
 *
 * Con todo ya aquí no pide nada: solo mira lo que hay. Lo que se lee es siempre
 * `usePlanesGuardados`; esto dice si aún está llegando o si no ha podido.
 */
export function useTraerMisPlanes(activo = true) {
  const catalogo = useCatalogoPlanes();
  const guardados = useRepositorioGuardados();
  const { usuarioId } = useSincronizacion();
  const cliente = useQueryClient();
  const inscripciones = useMisPlanes().data ?? [];
  // En la clave, para que empezar otro sea otra descarga: su espera y su fallo no
  // se confunden con los de los que ya estaban.
  const ids = [...new Set(inscripciones.map(({ planId }) => planId))].sort();

  return useQuery({
    queryKey: clavesConsulta.descarga(usuarioId, ids),
    queryFn: async () => {
      try {
        await traerPlanes({ inscripciones, catalogo, guardados });
        return true;
      } finally {
        // También si falló: alguno pudo llegar.
        await cliente.invalidateQueries({ queryKey: clavesConsulta.guardados(usuarioId) });
      }
    },
    enabled: activo && ids.length > 0,
    // Solo mientras falte algo. Nadie avisa de que ha vuelto la conexión.
    refetchInterval: ({ state }) =>
      state.status === 'error' ? configuracion.sincronizacion.intervaloMs : false,
  });
}

/**
 * Días leídos de cada plan, todos de una vez.
 *
 * Una sola consulta para toda la lista: pedirlo por inscripción sería una
 * consulta por fila en pantalla.
 */
export function useDiasLeidos() {
  const repositorio = useRepositorioSeguimiento();
  const { usuarioId } = useSincronizacion();

  return useQuery({
    queryKey: clavesConsulta.leidos(usuarioId),
    queryFn: () => repositorio.leidosPorInscripcion(),
  });
}

export function useProgreso(inscripcionId: string) {
  const repositorio = useRepositorioSeguimiento();
  const { usuarioId } = useSincronizacion();

  return useQuery({
    queryKey: clavesConsulta.progreso(usuarioId, inscripcionId),
    queryFn: () => repositorio.diasDe(inscripcionId),
    enabled: inscripcionId.length > 0,
  });
}

export function useEmpezarPlan() {
  const repositorio = useRepositorioSeguimiento();
  const { usuarioId } = useSincronizacion();
  const cliente = useQueryClient();

  return useMutation({
    mutationFn: (planId: string) => repositorio.empezar(planId),
    onSuccess: () => {
      void cliente.invalidateQueries({ queryKey: clavesConsulta.inscripciones(usuarioId) });
    },
  });
}

export function useRepetirPlan() {
  const repositorio = useRepositorioSeguimiento();
  const { usuarioId } = useSincronizacion();
  const cliente = useQueryClient();

  return useMutation({
    mutationFn: (inscripcionId: string) => repositorio.repetir(inscripcionId),
    // Se espera a que la lista la tenga: la pantalla abre enseguida su primer día.
    onSuccess: () =>
      cliente.invalidateQueries({ queryKey: clavesConsulta.inscripciones(usuarioId) }),
  });
}

export function useCompletarDia() {
  const repositorio = useRepositorioSeguimiento();
  const { usuarioId } = useSincronizacion();
  const cliente = useQueryClient();

  return useMutation({
    mutationFn: (parametros: {
      readonly inscripcionId: string;
      readonly numero: number;
      readonly totalDias: number;
      readonly reflexion?: string;
    }) => repositorio.completarDia(parametros),
    onSuccess: () => {
      // Se invalida la rama entera de lo propio, no el catálogo: marcar un día
      // no cambia lo que QFaith publica.
      void cliente.invalidateQueries({ queryKey: ['planes', 'mios', usuarioId] });
    },
  });
}

/** Corrige lo escrito en un día ya leído. No mueve el plan ni cambia la fecha. */
export function useReescribirReflexion() {
  const repositorio = useRepositorioSeguimiento();
  const { usuarioId } = useSincronizacion();
  const cliente = useQueryClient();

  return useMutation({
    mutationFn: (parametros: {
      readonly inscripcionId: string;
      readonly numero: number;
      readonly reflexion: string;
    }) => repositorio.reescribirReflexion(parametros),
    onSuccess: ({ inscripcionId }) => {
      void cliente.invalidateQueries({
        queryKey: clavesConsulta.progreso(usuarioId, inscripcionId),
      });
    },
  });
}

export function useCambiarEstadoPlan() {
  const repositorio = useRepositorioSeguimiento();
  const { usuarioId } = useSincronizacion();
  const cliente = useQueryClient();

  return useMutation({
    mutationFn: async (parametros: {
      readonly inscripcionId: string;
      readonly accion: 'pausar' | 'retomar' | 'abandonar';
    }) => {
      const { inscripcionId, accion } = parametros;
      if (accion === 'pausar') return repositorio.pausar(inscripcionId);
      if (accion === 'retomar') return repositorio.retomar(inscripcionId);
      return repositorio.abandonar(inscripcionId);
    },
    onSuccess: () => {
      void cliente.invalidateQueries({ queryKey: ['planes', 'mios', usuarioId] });
    },
  });
}
