// Puente entre las pantallas de la agenda y los casos de uso.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';

import { useCumplidos, useHabitos } from '@modules/habitos/hooks/useHabitos';
import { useEventos, useMisIglesias } from '@modules/iglesia/hooks/useIglesia';
import { usePeticionesConAviso } from '@modules/oracion/hooks/useOracion';
import { useAcciones } from '@modules/sermones/hooks/useSermones';
import { useSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import { cargaFallida, type CargaFallida } from '@shared/errores/fallos';
import { claveDeDominio, clavesDerivadas } from '@shared/services/keys/servicioClaves';
import type { RepositorioIglesia } from '@shared/services/supabase/repositorioIglesia';

import type { Apunte, BorradorApunte } from '../models/apunte';
import {
  crearRepositorioAgenda,
  type LecturaAgenda,
  type RepositorioAgenda,
} from '../repositories/repositorioAgenda';
import {
  alternarHecha,
  cambiarDesde,
  guardarApunte,
  pasarA,
  quitarApunte,
  type Alcance,
  type CualApunte,
} from '../use-cases/gestionAgenda';
import type { LoQueHay } from '../use-cases/reunirDias';

const clavesConsulta = {
  todo: (usuarioId: string) => ['agenda', usuarioId] as const,
  apuntes: (usuarioId: string) => ['agenda', usuarioId, 'apuntes'] as const,
};

function useRepositorioAgenda(): RepositorioAgenda {
  const { motor, almacen, usuarioId } = useSincronizacion();
  return useMemo(
    () =>
      crearRepositorioAgenda({
        motor,
        almacen,
        usuarioId,
        claveAgenda: () => claveDeDominio('agenda'),
        claveHash: () => clavesDerivadas().claveHash,
      }),
    [motor, almacen, usuarioId],
  );
}

export function useBuscarApunte(): (id: string) => Promise<Apunte | null> {
  return useRepositorioAgenda().obtener;
}

/** Todo lo apuntado. Al releer solo se abre lo que haya cambiado. */
export function useApuntes() {
  const repositorio = useRepositorioAgenda();
  const { usuarioId } = useSincronizacion();
  const cliente = useQueryClient();
  const queryKey = clavesConsulta.apuntes(usuarioId);
  return useQuery({
    queryKey,
    queryFn: () => repositorio.leer(cliente.getQueryData<LecturaAgenda>(queryKey)),
    // Lleva dentro un mapa: compararlo dato a dato costaría más que volver a pintar.
    structuralSharing: false,
  });
}

export interface AgendaEntera {
  readonly hay: LoQueHay;
  readonly ilegibles: number;
  /** Solo lo de la agenda: lo de otros sitios llega cuando llega. */
  readonly cargando: boolean;
  readonly sinCargar: CargaFallida | null;
  /** Hay una iglesia y no se han podido traer sus eventos. */
  readonly sinEventos: CargaFallida | null;
}

const NINGUNO: readonly never[] = [];

/** Lo que hay en la agenda y lo que tiene día en los demás sitios. */
export function useAgenda(repositorioIglesia?: RepositorioIglesia): AgendaEntera {
  const apuntes = useApuntes();
  const habitos = useHabitos().data?.habitos ?? NINGUNO;
  const cumplidos = useCumplidos(habitos);
  const peticiones = usePeticionesConAviso().data ?? NINGUNO;
  const acciones = useAcciones().data ?? NINGUNO;
  const iglesias = useMisIglesias(repositorioIglesia);
  const activa = (iglesias.data ?? []).find(({ membresia }) => membresia.estado === 'active');
  const eventos = useEventos(activa?.iglesia.id ?? null, repositorioIglesia);

  const suyos = apuntes.data?.apuntes ?? NINGUNO;
  const deLaIglesia = eventos.data ?? NINGUNO;
  return {
    hay: useMemo(
      () => ({ apuntes: suyos, habitos, cumplidos, peticiones, acciones, eventos: deLaIglesia }),
      [suyos, habitos, cumplidos, peticiones, acciones, deLaIglesia],
    ),
    ilegibles: apuntes.data?.ilegibles ?? 0,
    cargando: apuntes.isPending,
    sinCargar: cargaFallida(apuntes),
    sinEventos: cargaFallida(eventos),
  };
}

function useRefresco(): () => Promise<void> {
  const { usuarioId } = useSincronizacion();
  const cliente = useQueryClient();
  return () => cliente.invalidateQueries({ queryKey: clavesConsulta.todo(usuarioId) });
}

export interface CambioDeApunte {
  readonly borrador: BorradorApunte;
  /** Si se cambia desde una de sus veces, cuál y a cuántas afecta. */
  readonly desde?: CualApunte & { readonly alcance: Alcance };
}

export function useGuardarApunte() {
  const repositorio = useRepositorioAgenda();
  const refrescar = useRefresco();
  return useMutation({
    mutationFn: ({ borrador, desde }: CambioDeApunte) =>
      desde === undefined
        ? guardarApunte(repositorio, borrador)
        : cambiarDesde(repositorio, desde, borrador, desde.alcance),
    // Se espera: al volver, lo apuntado ya está en su sitio.
    onSuccess: refrescar,
  });
}

export function useAlternarTarea() {
  const repositorio = useRepositorioAgenda();
  const refrescar = useRefresco();
  return useMutation({
    // De una en una: dos toques seguidos leerían los dos «sin hacer».
    scope: { id: 'agenda.hechas' },
    mutationFn: (cual: CualApunte) => alternarHecha(repositorio, cual),
    onSuccess: refrescar,
  });
}

export function usePasarA() {
  const repositorio = useRepositorioAgenda();
  const refrescar = useRefresco();
  return useMutation({
    mutationFn: ({ a, ...cual }: CualApunte & { readonly a: string }) =>
      pasarA(repositorio, cual, a),
    onSuccess: refrescar,
  });
}

export function useQuitarApunte() {
  const repositorio = useRepositorioAgenda();
  const refrescar = useRefresco();
  return useMutation({
    mutationFn: ({ alcance, ...cual }: CualApunte & { readonly alcance: Alcance }) =>
      quitarApunte(repositorio, cual, alcance),
    onSuccess: refrescar,
  });
}
