// Puente entre las pantallas y lo que se prepara para predicar o enseñar.
//
// Solo sabe de ello. La agenda pregunta aquí qué día cae cada cosa.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo } from 'react';

import { useOlvidarLoAMedias } from '@modules/borradores/hooks/useBorradores';
import { useSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import type { DesdeFormulario, MarcaDeVersion } from '@shared/database/tipos';
import type { Lectura } from '@shared/services/contenido/repositorioCifrado';
import { claveDeDominio, clavesDerivadas } from '@shared/services/keys/servicioClaves';

import type { BorradorPredicacion, ContenidoPredicacion, Predicacion } from '../models/predicacion';
import {
  crearRepositorioPredicaciones,
  TIPO_PREDICACION,
  type RepositorioPredicaciones,
} from '../repositories/repositorioPredicaciones';
import {
  guardarPasos,
  loQueHay,
  paraOtraVez,
  prepararContenido,
} from '../use-cases/gestionPredicaciones';
import type { CambioDePasos } from '../use-cases/pasos';

export const clavesDePredicaciones = {
  todo: (usuarioId: string) => ['predicaciones', usuarioId] as const,
  lista: (usuarioId: string) => ['predicaciones', usuarioId, 'lista'] as const,
};

export function useRepositorioPredicaciones(): RepositorioPredicaciones {
  const { motor, almacen, usuarioId } = useSincronizacion();
  return useMemo(
    () =>
      crearRepositorioPredicaciones({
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
export function usePredicaciones() {
  const repositorio = useRepositorioPredicaciones();
  const { usuarioId } = useSincronizacion();
  const cliente = useQueryClient();
  const queryKey = clavesDePredicaciones.lista(usuarioId);
  return useQuery({
    queryKey,
    queryFn: () => repositorio.leer(cliente.getQueryData<Lectura<ContenidoPredicacion>>(queryKey)),
    // Lleva dentro un mapa: compararlo dato a dato costaría más que volver a pintar.
    structuralSharing: false,
  });
}

/** Una sola, para quien llega a ella sin pasar por la lista. */
export function useBuscarPredicacion(): (id: string) => Promise<Predicacion | null> {
  return useRepositorioPredicaciones().obtener;
}

/** El único sitio desde el que se escribe una. Sin `id`, es nueva. */
function useEscribir() {
  const repositorio = useRepositorioPredicaciones();
  return useCallback(
    (
      id: string | undefined,
      contenido: ContenidoPredicacion,
      marca?: MarcaDeVersion,
    ): Promise<Predicacion> =>
      repositorio.guardar({ ...(id === undefined ? {} : { id }), contenido, marca }),
    [repositorio],
  );
}

function useRefresco(): () => Promise<void> {
  const { usuarioId } = useSincronizacion();
  const cliente = useQueryClient();
  return () => cliente.invalidateQueries({ queryKey: clavesDePredicaciones.todo(usuarioId) });
}

export function useGuardarPredicacion() {
  const escribir = useEscribir();
  const refrescar = useRefresco();
  return useMutation({
    mutationFn: async (borrador: DesdeFormulario<BorradorPredicacion>) =>
      escribir(borrador.id, prepararContenido(borrador), borrador.marca),
    // Se espera: al volver, lo escrito ya está en su sitio.
    onSuccess: refrescar,
  });
}

/** De una en una: marcar dos pasos seguidos no puede perder el primero. */
export function useGuardarPasos() {
  const { obtener } = useRepositorioPredicaciones();
  const escribir = useEscribir();
  const refrescar = useRefresco();
  return useMutation({
    scope: { id: 'predicaciones.pasos' },
    mutationFn: ({ id, ...cambio }: CambioDePasos & { readonly id: string }) =>
      guardarPasos({ obtener, escribir }, id, cambio),
    onSuccess: () => void refrescar(),
  });
}

/** Una nueva con lo mismo. La de antes no se toca. */
export function useUsarOtraVez() {
  const { obtener } = useRepositorioPredicaciones();
  const escribir = useEscribir();
  const refrescar = useRefresco();
  return useMutation({
    mutationFn: async (id: string) => escribir(undefined, paraOtraVez(await loQueHay(obtener, id))),
    onSuccess: refrescar,
  });
}

/** A la papelera, y con ella lo que hubiera a medio escribir. */
export function useEliminarPredicacion() {
  const { eliminar } = useRepositorioPredicaciones();
  const refrescar = useRefresco();
  const olvidar = useOlvidarLoAMedias();
  return useMutation({
    mutationFn: async (id: string) => {
      await eliminar(id);
      await olvidar(TIPO_PREDICACION, (clave) => clave === id);
    },
    onSuccess: refrescar,
  });
}
