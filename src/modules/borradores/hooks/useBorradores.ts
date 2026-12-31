// Puente entre los formularios y los borradores.
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { useSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import type { PorSeguir } from '@shared/navigation/tipos';
import { claveDeDominio, clavesDerivadas } from '@shared/services/keys/servicioClaves';

import type { LugarDeBorrador, TipoConBorrador } from '../models/borrador';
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
 * Lo que se borra desde fuera de su formulario se lleva también lo que se estaba
 * cambiando: si no, se seguiría invitando a terminarlo.
 */
export function useOlvidarLoAMedias(): (
  tipo: TipoConBorrador,
  esSuyo: (clave: string) => boolean,
) => Promise<void> {
  const repositorio = useRepositorioBorradores();
  const { usuarioId } = useSincronizacion();
  const consultas = useQueryClient();
  return useCallback(
    async (tipo, esSuyo) => {
      try {
        const suyos = (await repositorio.listar()).filter(
          (lugar) => lugar.tipo === tipo && esSuyo(lugar.clave),
        );
        if (suyos.length === 0) return;
        await Promise.all(suyos.map((lugar) => repositorio.quitar(lugar)));
        await consultas.invalidateQueries({ queryKey: clavesConsulta.pendientes(usuarioId) });
      } catch {
        // Lo que se quería borrar ya está borrado. Esto se puede descartar al abrirlo.
      }
    },
    [consultas, repositorio, usuarioId],
  );
}

export interface LoQueSeEscribe {
  /** Hay un formulario delante. */
  readonly abierto: boolean;
  /** Y tiene algo escrito. Sin decirlo, se cuenta como que sí. */
  readonly sinGuardar?: boolean;
  /** Eso que se pide es lo que ya está delante: no hay nada que abrir, ni que esperar. */
  readonly yaEsta?: (clave: string) => boolean;
}

/**
 * Atiende la petición una sola vez.
 *
 * La pestaña de Oración ya está montada cuando llega, y la petición se queda en
 * su ruta: mirando solo si la hay, al cerrar el formulario se volvería a abrir.
 *
 * Con algo a medio escribir no se cierra, que se perdería: se abre en cuanto se cierre.
 * Antes se olvidaba, y quien había tocado un aviso no llegaba a lo suyo. Espera al cierre y
 * no a que quede sin cambios: borrar lo escrito para empezar otra vez no es haber acabado.
 */
export function usePorSeguir(
  porSeguir: PorSeguir | undefined,
  abrir: (clave: string, porSeguir: PorSeguir) => void,
  { abierto, sinGuardar = true, yaEsta }: LoQueSeEscribe = { abierto: false },
): void {
  const [atendida, setAtendida] = useState<PorSeguir | undefined>(undefined);
  const [enEspera, setEnEspera] = useState<PorSeguir | undefined>(undefined);
  if (porSeguir === atendida) return;
  if (porSeguir !== undefined && abierto) {
    if (yaEsta?.(porSeguir.clave) === true) {
      setAtendida(porSeguir);
      return;
    }
    if (porSeguir === enEspera) return;
    if (sinGuardar) {
      setEnEspera(porSeguir);
      return;
    }
  }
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
