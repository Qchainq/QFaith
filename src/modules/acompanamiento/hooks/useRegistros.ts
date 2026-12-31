// Puente entre las pantallas y lo que hay guardado de cada acompañamiento.
//
// No sabe de personas ni de la agenda: son ellas las que preguntan aquí.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo } from 'react';

import { useSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import type { DependenciasDeSesion, Lectura } from '@shared/services/contenido/repositorioCifrado';
import { claveDeDominio, clavesDerivadas } from '@shared/services/keys/servicioClaves';

import type { ContenidoAcompanamiento, ContenidoNota, DentroDeNota } from '../models/registros';
import {
  crearRepositorioRegistros,
  type RepositorioRegistros,
} from '../repositories/repositorioRegistros';
import { abrirNota, guardarNota, type NotaEscrita } from '../use-cases/notas';
import { reunirAcompanamientos, type LosAcompanamientos } from '../use-cases/reunir';

export const clavesDeAcompanamiento = {
  todo: (usuarioId: string) => ['acompanamiento', usuarioId] as const,
  lista: (usuarioId: string) => ['acompanamiento', usuarioId, 'lista'] as const,
  // Dentro de la lista: quitar algo cambia las dos.
  quitados: (usuarioId: string) => ['acompanamiento', usuarioId, 'lista', 'quitados'] as const,
  servidor: (usuarioId: string) => ['acompanamiento', usuarioId, 'servidor'] as const,
  // Aparte: cambiar algo no deja viejo lo que se guardó.
  visto: (usuarioId: string) => ['acompanamiento-visto', usuarioId] as const,
  alDia: (usuarioId: string) => ['acompanamiento-al-dia', usuarioId] as const,
};

export function useDependencias(): DependenciasDeSesion {
  const { motor, almacen, usuarioId } = useSincronizacion();
  return useMemo(
    () => ({
      motor,
      almacen,
      usuarioId,
      clave: () => claveDeDominio('agenda'),
      claveHash: () => clavesDerivadas().claveHash,
    }),
    [motor, almacen, usuarioId],
  );
}

export function useRepositorioRegistros(): RepositorioRegistros {
  const dependencias = useDependencias();
  return useMemo(() => crearRepositorioRegistros(dependencias), [dependencias]);
}

/** Todo lo guardado. Al releer solo se abre lo que haya cambiado. */
export function useRegistros() {
  const repositorio = useRepositorioRegistros();
  const { usuarioId } = useSincronizacion();
  const cliente = useQueryClient();
  const queryKey = clavesDeAcompanamiento.lista(usuarioId);
  return useQuery({
    queryKey,
    queryFn: () =>
      repositorio.leer(cliente.getQueryData<Lectura<ContenidoAcompanamiento>>(queryKey)),
    // Lleva dentro un mapa: compararlo dato a dato costaría más que volver a pintar.
    structuralSharing: false,
  });
}

/** Lo que está en la papelera. */
export function useRegistrosQuitados() {
  const repositorio = useRepositorioRegistros();
  const { usuarioId } = useSincronizacion();
  return useQuery({
    queryKey: clavesDeAcompanamiento.quitados(usuarioId),
    queryFn: repositorio.leerQuitados,
  });
}

const NADA: LosAcompanamientos = reunirAcompanamientos([]);

/** Lo de cada persona, y lo de quien es acompañado. Vacío mientras llega. */
export function useLosAcompanamientos(): LosAcompanamientos {
  const { data } = useRegistros();
  return useMemo(() => (data === undefined ? NADA : reunirAcompanamientos(data.todos)), [data]);
}

export function useRefrescarAcompanamientos(): () => Promise<void> {
  const { usuarioId } = useSincronizacion();
  const cliente = useQueryClient();
  return useCallback(
    () => cliente.invalidateQueries({ queryKey: clavesDeAcompanamiento.lista(usuarioId) }),
    [cliente, usuarioId],
  );
}

/**
 * Hace algo con lo guardado: `await hacer((donde) => anadirTemas(donde, …))`. Funciona sin
 * conexión, y se espera a releerlo: al volver, ya está en su sitio. Lanza si no ha podido.
 */
export function useHacerConRegistros() {
  const repositorio = useRepositorioRegistros();
  const refrescar = useRefrescarAcompanamientos();
  const { mutateAsync, isPending } = useMutation({
    mutationFn: (tarea: (donde: RepositorioRegistros) => Promise<unknown>) => tarea(repositorio),
    onSettled: refrescar,
    gcTime: 0,
  });
  const hacer = useCallback(
    <T>(tarea: (donde: RepositorioRegistros) => Promise<T>): Promise<T> =>
      mutateAsync(tarea) as Promise<T>,
    [mutateAsync],
  );
  return { hacer, trabajando: isPending };
}

/**
 * Abre lo que dice una nota protegida. **Solo detrás de `PuertaDelArca`**, y nunca en la caché
 * de consultas: se vuelve a cerrar al dejar de mirarla.
 */
export function useAbrirNota(): (
  nota: Pick<ContenidoNota, 'selloId' | 'sobre'>,
) => DentroDeNota | null {
  const dependencias = useDependencias();
  return useCallback(
    (nota) => {
      try {
        return abrirNota(dependencias, nota);
      } catch {
        return null;
      }
    },
    [dependencias],
  );
}

export function useGuardarNota() {
  const dependencias = useDependencias();
  const repositorio = useRepositorioRegistros();
  const refrescar = useRefrescarAcompanamientos();
  return useMutation({
    mutationFn: (nota: NotaEscrita) => guardarNota(dependencias, repositorio, nota),
    onSuccess: refrescar,
    // Lo escrito no se queda en la caché de mutaciones cuando ya está guardado.
    gcTime: 0,
  });
}
