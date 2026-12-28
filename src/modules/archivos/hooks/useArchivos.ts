// Puente entre las pantallas y el repositorio de archivos.
//
// Los archivos no tienen pantalla propia: se adjuntan a un memorial, a una
// entrada del diario, a una oración o a la nota de un sermón. Por eso todo
// aquí lleva el registro de destino como parámetro y la caché se organiza por
// ese destino.
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';

import { useSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import {
  claveDeDominio,
  clavesDerivadas,
  envoltoriosAnteriores,
} from '@shared/services/keys/servicioClaves';

import type { OrigenArchivo } from '../models/archivo';
import {
  crearRepositorioArchivos,
  type RepositorioArchivos,
} from '../repositories/repositorioArchivos';

export const clavesConsulta = {
  deOrigen: (usuarioId: string, origen: OrigenArchivo, origenId: string) =>
    ['archivos', usuarioId, origen, origenId] as const,
};

export function useRepositorioArchivos(): RepositorioArchivos {
  const { motor, almacen, usuarioId, almacenamientoRemoto, almacenamientoLocal } =
    useSincronizacion();

  return useMemo(
    () =>
      crearRepositorioArchivos({
        motor,
        almacen,
        usuarioId,
        remoto: almacenamientoRemoto,
        local: almacenamientoLocal,
        claveMedios: () => claveDeDominio('medios'),
        claveEnvoltorio: () => clavesDerivadas().claveEnvoltorio,
        envoltoriosAnteriores,
        claveHash: () => clavesDerivadas().claveHash,
      }),
    [motor, almacen, usuarioId, almacenamientoRemoto, almacenamientoLocal],
  );
}

export function useAdjuntos(origen: OrigenArchivo, origenId: string) {
  const repositorio = useRepositorioArchivos();
  const { usuarioId } = useSincronizacion();

  return useQuery({
    queryKey: clavesConsulta.deOrigen(usuarioId, origen, origenId),
    queryFn: () => repositorio.deOrigen(origen, origenId),
    // Lleva las miniaturas: al cerrar no quedan descifradas.
    gcTime: 0,
  });
}

/** Volver a leerlos después de tocarlos. Se puede esperar a que esté. */
export function useReleerAdjuntos(origen: OrigenArchivo, origenId: string): () => Promise<void> {
  const { usuarioId } = useSincronizacion();
  const cliente = useQueryClient();
  return () =>
    cliente.invalidateQueries({ queryKey: clavesConsulta.deOrigen(usuarioId, origen, origenId) });
}
