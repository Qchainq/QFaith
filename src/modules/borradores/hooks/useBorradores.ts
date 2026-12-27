// Puente entre los formularios y los borradores.
import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';

import { useSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import { claveDeDominio, clavesDerivadas } from '@shared/services/keys/servicioClaves';

import type { Pendiente } from '../models/borrador';
import {
  crearRepositorioBorradores,
  type RepositorioBorradores,
} from '../repositories/repositorioBorradores';

export const clavesConsulta = {
  pendientes: (usuarioId: string) => ['borradores', usuarioId, 'pendientes'] as const,
  formulario: (usuarioId: string, { tipo, clave }: Pendiente) =>
    ['borradores', usuarioId, 'formulario', tipo, clave] as const,
};

export function useRepositorioBorradores(): RepositorioBorradores {
  const { almacen, usuarioId } = useSincronizacion();
  return useMemo(
    () =>
      crearRepositorioBorradores({
        almacen,
        usuarioId,
        claveDeDominio,
        claveHash: () => clavesDerivadas().claveHash,
      }),
    [almacen, usuarioId],
  );
}

/** Lo que se quedó a medias, sin abrirlo. */
export function usePendientes() {
  const repositorio = useRepositorioBorradores();
  const { usuarioId } = useSincronizacion();
  return useQuery({
    queryKey: clavesConsulta.pendientes(usuarioId),
    queryFn: () => repositorio.listar(),
  });
}

/** Lo que pide quien viene de fuera a terminar algo. Cada petición es otro objeto. */
export interface PorSeguir {
  readonly clave: string;
}

/**
 * Atiende la petición una sola vez.
 *
 * La pestaña de Oración ya está montada cuando llega, y la petición se queda en
 * su ruta: mirando solo si la hay, al cerrar el formulario se volvería a abrir.
 */
export function usePorSeguir(
  porSeguir: PorSeguir | undefined,
  abrir: (clave: string) => void,
): void {
  const [atendida, setAtendida] = useState<PorSeguir | undefined>(undefined);
  if (porSeguir === atendida) return;
  setAtendida(porSeguir);
  if (porSeguir !== undefined) abrir(porSeguir.clave);
}
