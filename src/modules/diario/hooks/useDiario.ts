// Puente entre las pantallas y los casos de uso.
//
// Es el único punto del módulo que conoce React Query, y el único que la
// pantalla llama. Nadie por encima toca el repositorio ni el motor
// (invariante 10).
import {
  queryOptions,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useMemo } from 'react';

import { useSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import type { DesdeFormulario } from '@shared/database/tipos';
import { claveDeDominio, clavesDerivadas } from '@shared/services/keys/servicioClaves';

import type { BorradorEntrada, EntradaDiario, EntradaEnLista } from '../models/entradaDiario';
import { agruparEtiquetas } from '../models/etiquetas';
import type { Filtro } from '../models/filtro';
import {
  crearRepositorioDiario,
  type EtiquetasEscritas,
  type Lectura,
  type OpcionesLista,
  type RepositorioDiario,
} from '../repositories/repositorioDiario';
import { eliminarEntrada, guardarEntrada, listarEntradas } from '../use-cases/gestionEntradas';

/** Clave de caché. Lleva el usuario dentro: dos cuentas no comparten caché. */
export const clavesConsulta = {
  /** Todo lo que sale de leerlas: al cambiar una se vuelve a mirar. */
  entradas: (usuarioId: string) => ['diario', usuarioId, 'entradas'] as const,
  lista: (usuarioId: string, filtro: Filtro | null) =>
    [...clavesConsulta.entradas(usuarioId), 'lista', filtro] as const,
  dias: (usuarioId: string) => [...clavesConsulta.entradas(usuarioId), 'dias'] as const,
  etiquetas: (usuarioId: string) => [...clavesConsulta.entradas(usuarioId), 'etiquetas'] as const,
};

export function useRepositorioDiario(): RepositorioDiario {
  const { motor, almacen, usuarioId } = useSincronizacion();

  return useMemo(
    () =>
      crearRepositorioDiario({
        motor,
        almacen,
        usuarioId,
        // Se piden en cada operación en lugar de capturarse: si la sesión se
        // bloquea, la siguiente llamada falla en vez de seguir usando material
        // que ya debería estar fuera de memoria.
        claveDiario: () => claveDeDominio('diario'),
        claveHash: () => clavesDerivadas().claveHash,
      }),
    [motor, almacen, usuarioId],
  );
}

/**
 * La lista del Diario, por páginas.
 *
 * Por páginas y no entera porque cada entrada hay que descifrarla, y con años
 * de escritura eso convierte abrir la pantalla en una espera: la medida está
 * en `rendimiento.medicion.test.ts` y el motivo, en `paginacion.ts`. Se pide
 * la siguiente cuando la persona llega abajo, que es cuando de verdad hace
 * falta.
 */
export function useEntradasDiario(filtro: Filtro | null = null) {
  const repositorio = useRepositorioDiario();
  const { usuarioId } = useSincronizacion();
  const cliente = useQueryClient();
  const etiquetas = useOpcionesDeEtiquetas();
  const soloLas = async (): Promise<OpcionesLista> => {
    if (filtro === null) return {};
    if (filtro.por === 'dia') return { dia: filtro.dia };
    const suya = agrupar(await cliente.fetchQuery(etiquetas)).etiquetas.find(
      ({ clave }) => clave === filtro.clave,
    );
    return { ids: suya?.entradas ?? new Set() };
  };

  return useInfiniteQuery({
    queryKey: clavesConsulta.lista(usuarioId, filtro),
    initialPageParam: 0,
    queryFn: async ({ pageParam: desde }) =>
      listarEntradas(repositorio, { ...(await soloLas()), desde }),
    getNextPageParam: (ultima) => ultima.siguiente,
  });
}

/** Los días de los que hay algo escrito. */
export function useDiasEscritos() {
  const repositorio = useRepositorioDiario();
  const { usuarioId } = useSincronizacion();
  return useQuery({
    queryKey: clavesConsulta.dias(usuarioId),
    queryFn: () => repositorio.diasEscritos(),
  });
}

function useOpcionesDeEtiquetas() {
  const repositorio = useRepositorioDiario();
  const { usuarioId } = useSincronizacion();
  const cliente = useQueryClient();
  const queryKey = clavesConsulta.etiquetas(usuarioId);
  return queryOptions({
    queryKey,
    queryFn: () => repositorio.etiquetas(cliente.getQueryData<EtiquetasEscritas>(queryKey)),
  });
}

const agrupar = ({ porEntrada, ilegibles }: EtiquetasEscritas) => ({
  etiquetas: agruparEtiquetas([...porEntrada].map(([id, { etiquetas }]) => [id, etiquetas])),
  ilegibles,
});

export const useEtiquetas = () => useQuery({ ...useOpcionesDeEtiquetas(), select: agrupar });

/**
 * Aplana las páginas en lo que la pantalla necesita.
 *
 * Los ilegibles se **suman** entre páginas: quedarse con los de la última
 * haría desaparecer el aviso al seguir bajando, y eso es justo lo que no
 * puede pasar con algo que la persona ha perdido.
 */
export function unirPaginas(paginas: readonly Lectura[]): {
  readonly entradas: readonly EntradaEnLista[];
  readonly ilegibles: number;
  readonly total: number;
} {
  return {
    entradas: paginas.flatMap((pagina) => [...pagina.entradas]),
    ilegibles: paginas.reduce((suma, pagina) => suma + pagina.ilegibles, 0),
    total: paginas[0]?.total ?? 0,
  };
}

/** Una sola entrada, para quien llega a ella sin pasar por la lista. */
export function useBuscarEntrada(): (id: string) => Promise<EntradaDiario | null> {
  return useRepositorioDiario().obtener;
}

export function useGuardarEntrada() {
  const repositorio = useRepositorioDiario();
  const { usuarioId } = useSincronizacion();
  const cliente = useQueryClient();

  return useMutation({
    mutationFn: (borrador: DesdeFormulario<BorradorEntrada>) =>
      guardarEntrada(repositorio, borrador),
    // La escritura ya está en la base local cuando esto se resuelve, así que
    // basta con releer. La invalidación no se devuelve a propósito: si se
    // devolviera, la mutación quedaría pendiente hasta que terminara la
    // relectura y la pantalla se quedaría en «guardando» sin motivo.
    onSuccess: () => {
      void cliente.invalidateQueries({ queryKey: clavesConsulta.entradas(usuarioId) });
    },
  });
}

export function useEliminarEntrada() {
  const repositorio = useRepositorioDiario();
  const { usuarioId } = useSincronizacion();
  const cliente = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => eliminarEntrada(repositorio, id),
    onSuccess: () => {
      void cliente.invalidateQueries({ queryKey: clavesConsulta.entradas(usuarioId) });
    },
  });
}
