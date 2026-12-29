// Lo último que se ha leído, y cómo se va anotando.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo } from 'react';

import { useSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import { claveDeDominio, clavesDerivadas } from '@shared/services/keys/servicioClaves';

import type { Lugar } from '../models/biblia';
import type { Lectura } from '../models/lecturas';
import {
  crearRepositorioLecturas,
  type RepositorioLecturas,
} from '../repositories/repositorioLecturas';

/** Pasar de largo por un capítulo, buscando otro, no es leerlo. */
export const LO_QUE_TARDA_EN_CONTAR = 5_000;

const claveDeLecturas = (usuarioId: string) => ['biblia', usuarioId, 'lecturas'] as const;

function useRepositorioLecturas(): RepositorioLecturas {
  const { almacen, usuarioId } = useSincronizacion();
  return useMemo(
    () =>
      crearRepositorioLecturas({
        almacen,
        usuarioId,
        // La de lo que se escribe al leer. Una propia no protegería nada más.
        claveNotas: () => claveDeDominio('notaBiblica'),
        claveHash: () => clavesDerivadas().claveHash,
      }),
    [almacen, usuarioId],
  );
}

export function useLecturas() {
  const repositorio = useRepositorioLecturas();
  const { usuarioId } = useSincronizacion();
  return useQuery({
    queryKey: claveDeLecturas(usuarioId),
    queryFn: () => repositorio.listar(),
  });
}

function useCambiarLecturas<T>(
  cambiar: (repositorio: RepositorioLecturas, dato: T) => Promise<void>,
) {
  const repositorio = useRepositorioLecturas();
  const { usuarioId } = useSincronizacion();
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: (dato: T) => cambiar(repositorio, dato),
    onSuccess: () => cliente.invalidateQueries({ queryKey: claveDeLecturas(usuarioId) }),
  });
}

export const useBorrarLecturas = () =>
  useCambiarLecturas<void>((repositorio) => repositorio.borrar());

/**
 * Anota un capítulo cuando lleva un rato abierto, o al momento con lo que devuelve: quien
 * lo da por leído ya ha dicho que lo leyó. Si no sale, no se dice: nadie lo ha pedido, y
 * no hay nada que la persona tenga que hacer.
 */
export function useAnotarLectura(
  { traduccionId, libro, capitulo }: Lugar,
  /** Cuántos versículos tiene lo que se está viendo. Cero mientras no haya llegado. */
  versiculos: number,
): () => void {
  const { mutate } = useCambiarLecturas<Omit<Lectura, 'leidaEn'>>((repositorio, leida) =>
    repositorio.anotar(leida),
  );
  useEffect(() => {
    if (versiculos === 0) return undefined;
    const espera = setTimeout(
      () => mutate({ traduccionId, libro, capitulo, versiculos }),
      LO_QUE_TARDA_EN_CONTAR,
    );
    return () => clearTimeout(espera);
  }, [mutate, traduccionId, libro, capitulo, versiculos]);
  return () => mutate({ traduccionId, libro, capitulo, versiculos });
}
