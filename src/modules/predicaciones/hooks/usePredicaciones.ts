// Puente entre las pantallas y lo que se prepara para predicar o enseñar.
//
// Solo sabe de ello. La agenda pregunta aquí qué día cae cada cosa.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo } from 'react';

import { useOlvidarLoAMedias } from '@modules/borradores/hooks/useBorradores';
import { useSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import type { DesdeFormulario } from '@shared/database/tipos';
import type { Ensayo, Vez } from '@shared/services/contenido/predicacion';
import { claveDeDominio, clavesDerivadas } from '@shared/services/keys/servicioClaves';

import { leerClaveDeParte } from '../models/clave';
import type {
  BorradorIlustracion,
  Ilustracion,
  PredicacionPorGuardar,
} from '../models/predicacion';
import {
  crearRepositorioPredicaciones,
  TIPO_PREDICACION,
  type LecturaDePredicaciones,
  type RepositorioPredicaciones,
} from '../repositories/repositorioPredicaciones';
import {
  cambiarPredicacion,
  cambiarSegunHaya,
  type AlGuardarParte,
} from '../use-cases/cambiarPredicacion';
import { loQueHay, paraOtraVez } from '../use-cases/gestionPredicaciones';
import { prepararIlustracion } from '../use-cases/ilustraciones';
import { conEnsayo, conVez } from '../use-cases/despues';
import type { CambioDelTaller } from '../use-cases/taller';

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

/**
 * Las predicaciones y las enseñanzas, en `data.todos`. Las ilustraciones sueltas, que se leen a
 * la vez, van aparte.
 */
export function usePredicaciones() {
  const repositorio = useRepositorioPredicaciones();
  const { usuarioId } = useSincronizacion();
  const cliente = useQueryClient();
  const queryKey = clavesDePredicaciones.lista(usuarioId);
  return useQuery({
    queryKey,
    // Al releer solo se abre lo que haya cambiado.
    queryFn: () => repositorio.leer(cliente.getQueryData<LecturaDePredicaciones>(queryKey)),
    // Lleva dentro un mapa: compararlo dato a dato costaría más que volver a pintar.
    structuralSharing: false,
  });
}

export function useBuscarIlustracion(): (id: string) => Promise<Ilustracion | null> {
  return useRepositorioPredicaciones().obtenerIlustracion;
}

function useRefresco(): () => Promise<void> {
  const { usuarioId } = useSincronizacion();
  const cliente = useQueryClient();
  return useCallback(
    () => cliente.invalidateQueries({ queryKey: clavesDePredicaciones.todo(usuarioId) }),
    [cliente, usuarioId],
  );
}

/** Una nueva, con lo que den `paraEmpezar` o `soloLaIdea`. */
export function useCrearPredicacion() {
  const repositorio = useRepositorioPredicaciones();
  const refrescar = useRefresco();
  return useMutation({
    mutationFn: (contenido: PredicacionPorGuardar) => repositorio.guardar({ contenido }),
    onSuccess: refrescar,
  });
}

/**
 * Cambia unas partes del taller sobre lo que haya guardado.
 *
 * Mientras se escribe se usa `useParteDelTaller`, que lo hace solo. Esto es para lo que se
 * cambia de un toque desde otro sitio.
 */
export function useCambiarPredicacion() {
  const repositorio = useRepositorioPredicaciones();
  const refrescar = useRefresco();
  return useMutation({
    mutationFn: async ({
      id,
      alGuardarParte,
      ...cambio
    }: CambioDelTaller & { readonly id: string; readonly alGuardarParte?: AlGuardarParte }) => {
      try {
        return await cambiarPredicacion(repositorio, id, cambio, alGuardarParte);
      } finally {
        // Sin esperarla, y antes de contestar: lo que se estuviera releyendo ya es viejo. Aunque
        // no saliera: puede haberse guardado lo que cabía.
        void refrescar();
      }
    },
  });
}

/**
 * Marca un paso, o lo desmarca, desde fuera de su pantalla: la agenda.
 *
 * De uno en uno: marcar dos seguidos no puede perder el primero.
 */
export function useMarcarPaso() {
  const repositorio = useRepositorioPredicaciones();
  const refrescar = useRefresco();
  return useMutation({
    scope: { id: 'predicaciones.pasos' },
    mutationFn: ({
      predicacionId,
      pasoId,
      hecho,
    }: {
      readonly predicacionId: string;
      readonly pasoId: string;
      readonly hecho: boolean;
    }) =>
      cambiarSegunHaya(repositorio, predicacionId, ({ pasos }) => ({
        pasos: pasos.map((paso) => (paso.id === pasoId ? { ...paso, hecho } : paso)),
      })),
    onSuccess: refrescar,
  });
}

/** Un ensayo que acaba. Se guardan los últimos. */
export function useApuntarEnsayo() {
  const repositorio = useRepositorioPredicaciones();
  const refrescar = useRefresco();
  return useMutation({
    mutationFn: ({ id, ensayo }: { readonly id: string; readonly ensayo: Ensayo }) =>
      cambiarSegunHaya(repositorio, id, ({ ensayos }) => ({ ensayos: conEnsayo(ensayos, ensayo) })),
    onSuccess: refrescar,
  });
}

/** Cómo fue una vez que se dio. La que ya estaba apuntada se corrige. */
export function useApuntarVez() {
  const repositorio = useRepositorioPredicaciones();
  const refrescar = useRefresco();
  return useMutation({
    mutationFn: ({ id, vez }: { readonly id: string; readonly vez: Vez }) =>
      cambiarSegunHaya(repositorio, id, ({ veces }) => ({ veces: conVez(veces, vez) })),
    onSuccess: refrescar,
  });
}

/** Una nueva con lo mismo y con su historia. La de antes no se toca. */
export function useUsarOtraVez() {
  const repositorio = useRepositorioPredicaciones();
  const refrescar = useRefresco();
  return useMutation({
    mutationFn: async (id: string) =>
      repositorio.guardar({
        contenido: paraOtraVez(await loQueHay(repositorio.obtener, id), new Date()),
      }),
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
      await olvidar(
        TIPO_PREDICACION,
        (clave) => clave === id || leerClaveDeParte(clave)?.id === id,
      );
    },
    onSuccess: refrescar,
  });
}

/** Sin `id`, es nueva. */
export function useGuardarIlustracion() {
  const repositorio = useRepositorioPredicaciones();
  const refrescar = useRefresco();
  return useMutation({
    mutationFn: async (borrador: DesdeFormulario<BorradorIlustracion>) =>
      repositorio.guardarIlustracion({
        ...(borrador.id === undefined ? {} : { id: borrador.id }),
        contenido: prepararIlustracion(borrador),
        marca: borrador.marca,
      }),
    onSuccess: refrescar,
  });
}

/** Va a la papelera. Las predicaciones que la usan llevan su copia, y no cambian. */
export const useEliminarIlustracion = useEliminarPredicacion;
