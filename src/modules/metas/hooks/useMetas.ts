// Puente entre las pantallas y las metas.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo } from 'react';

import { useOlvidarLoAMedias } from '@modules/borradores/hooks/useBorradores';
import { useHabitos } from '@modules/habitos/hooks/useHabitos';
import {
  clavesConsulta as clavesDePlanes,
  useRepositorioSeguimiento,
} from '@modules/planes/hooks/usePlanes';
import { usePredicaciones } from '@modules/predicaciones/hooks/usePredicaciones';
import type { HechosRecientes } from '@modules/progreso/hooks/useHechosRecientes';
import { useSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import type { DesdeFormulario } from '@shared/database/tipos';
import { cargaFallida, type CargaFallida } from '@shared/errores/fallos';
import { diaDe } from '@shared/i18n/fechas';
import type { Lectura } from '@shared/services/contenido/repositorioCifrado';
import { claveDeDominio, clavesDerivadas } from '@shared/services/keys/servicioClaves';

import {
  EN_MARCHA_COMO_MUCHO,
  type BorradorMeta,
  type ContenidoMeta,
  type Meta,
} from '../models/meta';
import {
  crearRepositorioMetas,
  TIPO_META,
  type RepositorioMetas,
} from '../repositories/repositorioMetas';
import {
  porAnotar,
  repartirMetas,
  type LoQueHayHecho,
  type MetasRepartidas,
} from '../use-cases/avance';
import {
  apuntar,
  cumplir,
  guardarMeta,
  pausar,
  quitarMarca,
  retomar,
} from '../use-cases/gestionMetas';

export const clavesDeMetas = {
  todo: (usuarioId: string) => ['metas', usuarioId] as const,
  lista: (usuarioId: string) => ['metas', usuarioId, 'lista'] as const,
};

export function useRepositorioMetas(): RepositorioMetas {
  const { motor, almacen, usuarioId } = useSincronizacion();
  return useMemo(
    () =>
      crearRepositorioMetas({
        motor,
        almacen,
        usuarioId,
        clave: () => claveDeDominio('habito'),
        claveHash: () => clavesDerivadas().claveHash,
      }),
    [motor, almacen, usuarioId],
  );
}

/** Lo guardado, sin contar. Al releer solo se abre lo que haya cambiado. */
function useMetasGuardadas() {
  const repositorio = useRepositorioMetas();
  const { usuarioId } = useSincronizacion();
  const cliente = useQueryClient();
  const queryKey = clavesDeMetas.lista(usuarioId);
  return useQuery({
    queryKey,
    queryFn: () => repositorio.leer(cliente.getQueryData<Lectura<ContenidoMeta>>(queryKey)),
    // Lleva dentro un mapa: compararlo dato a dato costaría más que volver a pintar.
    structuralSharing: false,
  });
}

/** Los planes que se siguen y cuánto se ha leído de cada uno. Las mismas consultas que Planes. */
function usePlanesDeLasMetas(activo: boolean) {
  const repositorio = useRepositorioSeguimiento();
  const { usuarioId } = useSincronizacion();
  const inscripciones = useQuery({
    queryKey: clavesDePlanes.inscripciones(usuarioId),
    queryFn: () => repositorio.inscripciones(),
    enabled: activo,
  });
  const leidos = useQuery({
    queryKey: clavesDePlanes.leidos(usuarioId),
    queryFn: () => repositorio.leidosPorInscripcion(),
    enabled: activo,
  });
  const planes = useMemo<LoQueHayHecho['planes'] | null>(() => {
    if (!activo) return [];
    if (inscripciones.data === undefined || leidos.data === undefined) return null;
    const cuantos = leidos.data;
    // De uno del catálogo, el nombre y lo que dura los guarda la meta: no hay que abrirlo.
    return inscripciones.data.map(({ id, propio, completadoEn }) => ({
      id,
      nombre: propio?.nombre ?? null,
      lecturas: propio?.lecturas.length ?? null,
      leidas: cuantos.get(id) ?? 0,
      terminadoEn: completadoEn,
    }));
  }, [activo, inscripciones.data, leidos.data]);
  return { planes, consultas: [inscripciones, leidos] as const };
}

export interface MisMetas extends MetasRepartidas {
  /** Las que hay y no se pueden abrir en este teléfono. */
  readonly ilegibles: number;
  /** Cabe otra en marcha. */
  readonly cabeOtra: boolean;
  /** No hay ninguna, ni en pausa ni cumplida. */
  readonly vacia: boolean;
}

export interface LecturaDeMetas {
  /** `null` mientras no se sabe. */
  readonly metas: MisMetas | null;
  readonly sinCargar: CargaFallida | null;
}

const NINGUNA: MetasRepartidas = { enMarcha: [], enPausa: [], cumplidas: [], enInicio: [] };

/**
 * Las metas con su avance, repartidas.
 *
 * `recientes` es de `useHechosRecientes`: la misma pantalla se lo da también a `useTuSemana`,
 * y así lo hecho se lee una sola vez.
 */
export function useMetas(recientes: HechosRecientes, ahora: Date): LecturaDeMetas {
  const guardadas = useMetasGuardadas();
  const habitos = useHabitos();
  const predicaciones = usePredicaciones();
  const todas = guardadas.data?.todos;
  const { planes, consultas } = usePlanesDeLasMetas(
    todas?.some(({ clase }) => clase === 'plan') ?? false,
  );

  const deHabitos = habitos.data?.habitos;
  const dePredicaciones = predicaciones.data?.todos;
  const { hay } = recientes;
  const ilegibles = guardadas.data?.ilegibles ?? 0;
  const metas = useMemo<MisMetas | null>(() => {
    if (todas === undefined) return null;
    // Sin ninguna no hay nada que contar, ni que esperar.
    if (todas.length === 0)
      return { ...NINGUNA, ilegibles, cabeOtra: true, vacia: ilegibles === 0 };
    if (
      hay === null ||
      planes === null ||
      deHabitos === undefined ||
      dePredicaciones === undefined
    ) {
      return null;
    }
    const repartidas = repartirMetas(todas, {
      ...hay,
      hoy: diaDe(ahora.toISOString()),
      habitos: deHabitos,
      planes,
      predicaciones: dePredicaciones,
    });
    return {
      ...repartidas,
      ilegibles,
      cabeOtra: repartidas.enMarcha.length < EN_MARCHA_COMO_MUCHO,
      vacia: false,
    };
  }, [todas, ilegibles, hay, planes, deHabitos, dePredicaciones, ahora]);

  // La que ha llegado por lo que se hizo en otro módulo se anota con su día: si después se
  // borra el plan, cumplida se queda. Hacerlo dos veces es hacerlo una, y si falla no se
  // cuenta: se ve igual, y se vuelve a intentar.
  const { mutate: anotar } = useCumplirMeta();
  useEffect(() => {
    if (metas !== null) porAnotar(metas).forEach((una) => anotar(una));
  }, [metas, anotar]);

  const fallida = cargaFallida(guardadas, habitos, predicaciones, ...consultas);
  return {
    metas,
    sinCargar:
      fallida ??
      (recientes.fallida
        ? { error: 'errores.cargar', alReintentar: recientes.volverAContar }
        : null),
  };
}

/** Una sola, para quien llega a ella sin pasar por la lista. */
export function useBuscarMeta(): (id: string) => Promise<Meta | null> {
  return useRepositorioMetas().obtener;
}

const elDiaDeHoy = (): string => diaDe(new Date().toISOString());

function useAccion<P>(hacer: (repositorio: RepositorioMetas, que: P) => Promise<unknown>) {
  const repositorio = useRepositorioMetas();
  const { usuarioId } = useSincronizacion();
  const cliente = useQueryClient();
  const refrescar = useCallback(
    () => cliente.invalidateQueries({ queryKey: clavesDeMetas.todo(usuarioId) }),
    [cliente, usuarioId],
  );
  return useMutation({
    mutationFn: async (que: P): Promise<void> => {
      await hacer(repositorio, que);
    },
    // Se espera: al volver, ya está en su sitio.
    onSuccess: refrescar,
  });
}

/** Pone una nueva, o cambia la que se diga. */
export const useGuardarMeta = () =>
  useAccion((repositorio, borrador: DesdeFormulario<BorradorMeta>) =>
    guardarMeta(repositorio, borrador, elDiaDeHoy()),
  );

/** «Hoy sí», o «+». Sin `dia`, es hoy. */
export const useApuntarEnMeta = () =>
  useAccion((repositorio, { id, dia }: { readonly id: string; readonly dia?: string }) =>
    apuntar(repositorio, { id, dia: dia ?? elDiaDeHoy() }),
  );

export const useQuitarMarca = () =>
  useAccion((repositorio, cual: { readonly id: string; readonly marcaId: string }) =>
    quitarMarca(repositorio, cual),
  );

/** «Dejarla por ahora». */
export const usePausarMeta = () =>
  useAccion((repositorio, id: string) => pausar(repositorio, id, elDiaDeHoy()));

export const useRetomarMeta = () =>
  useAccion((repositorio, id: string) => retomar(repositorio, id));

/** Sin `dia`, es hoy. */
export const useCumplirMeta = () =>
  useAccion((repositorio, { id, dia }: { readonly id: string; readonly dia?: string }) =>
    cumplir(repositorio, { id, dia: dia ?? elDiaDeHoy() }),
  );

/** A la papelera, y con ella lo que hubiera a medio escribir. */
export function useEliminarMeta() {
  const olvidar = useOlvidarLoAMedias();
  return useAccion(async (repositorio, id: string) => {
    await repositorio.eliminar(id);
    await olvidar(TIPO_META, (clave) => clave === id);
  });
}
