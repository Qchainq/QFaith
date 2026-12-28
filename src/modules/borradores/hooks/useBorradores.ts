// Puente entre los formularios y los borradores.
import { useQuery } from '@tanstack/react-query';
import { useEffect, useMemo, useRef, useState } from 'react';

import { useSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import type { PorSeguir } from '@shared/navigation/tipos';
import { claveDeDominio, clavesDerivadas } from '@shared/services/keys/servicioClaves';

import type { LugarDeBorrador } from '../models/borrador';
import {
  crearRepositorioBorradores,
  type RepositorioBorradores,
} from '../repositories/repositorioBorradores';

export const clavesConsulta = {
  pendientes: (usuarioId: string) => ['borradores', usuarioId, 'pendientes'] as const,
  formulario: (usuarioId: string, { tipo, clave }: LugarDeBorrador) =>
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

/**
 * Atiende la petición una sola vez.
 *
 * La pestaña de Oración ya está montada cuando llega, y la petición se queda en
 * su ruta: mirando solo si la hay, al cerrar el formulario se volvería a abrir.
 */
export function usePorSeguir(
  porSeguir: PorSeguir | undefined,
  abrir: (clave: string, porSeguir: PorSeguir) => void,
): void {
  const [atendida, setAtendida] = useState<PorSeguir | undefined>(undefined);
  if (porSeguir === atendida) return;
  setAtendida(porSeguir);
  if (porSeguir !== undefined) abrir(porSeguir.clave, porSeguir);
}

/**
 * Al cerrar lo que se abrió desde la búsqueda, se vuelve a ella. Una sola vez: la
 * petición se queda en la ruta, y lo siguiente que se abra ya no viene de allí.
 *
 * Espera a que el módulo haya cerrado lo suyo (`cerrado`). Irse antes toparía con la
 * guardia del formulario, que preguntaría por lo que se acaba de guardar.
 *
 * Devuelve cómo olvidarlo: quien pide ir a otra parte del módulo se queda en él.
 */
export function useRegresar(
  porSeguir: PorSeguir | undefined,
  cerrado: boolean,
  alRegresar: (() => void) | undefined,
): () => void {
  const abierta = useRef<PorSeguir | undefined>(undefined);
  const hecha = useRef<PorSeguir | undefined>(undefined);
  useEffect(() => {
    if (porSeguir?.regresar !== true || porSeguir === hecha.current) return;
    if (!cerrado) {
      abierta.current = porSeguir;
      return;
    }
    // Todavía no se ha abierto: un día de un plan espera a que se lean los planes.
    if (porSeguir !== abierta.current) return;
    hecha.current = porSeguir;
    alRegresar?.();
  }, [porSeguir, cerrado, alRegresar]);
  return () => {
    hecha.current = porSeguir;
  };
}
