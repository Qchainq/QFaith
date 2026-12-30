// Puente entre las pantallas de la agenda y los casos de uso.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';

import { useOlvidarLoAMedias } from '@modules/borradores/hooks/useBorradores';
import { useCumplidos, useHabitos } from '@modules/habitos/hooks/useHabitos';
import { useEventosDeMisIglesias } from '@modules/iglesia/hooks/useIglesia';
import { usePeticionesConAviso } from '@modules/oracion/hooks/useOracion';
import { usePersonas } from '@modules/personas/hooks/usePersonas';
import { usePredicaciones } from '@modules/predicaciones/hooks/usePredicaciones';
import { useAcciones } from '@modules/sermones/hooks/useSermones';
import { useSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import type { DesdeFormulario } from '@shared/database/tipos';
import { cargaFallida, type CargaFallida } from '@shared/errores/fallos';
import { diaDe } from '@shared/i18n/fechas';
import type { RepositorioIglesia } from '@shared/services/supabase/repositorioIglesia';

import type { Apunte, BorradorApunte } from '../models/apunte';
import { leerClaveDeFormulario } from '../models/clave';
import type { LecturaAgenda } from '../repositories/repositorioAgenda';
import {
  alternarHecha,
  cambiarDesde,
  guardarApunte,
  pasarA,
  quitarApunte,
  type Alcance,
  type CualApunte,
} from '../use-cases/gestionAgenda';
import { seguirALaCita, type CambioDeCita } from '../use-cases/gestionEncuentros';
import type { LoQueHay } from '../use-cases/reunirDias';
import { EN_FILA, useDondeSeGuardan, useEncuentros, useRefrescarEncuentros } from './useEncuentros';
import { clavesDeAgenda, useRepositorioAgenda } from './useRepositorioAgenda';

export function useBuscarApunte(): (id: string) => Promise<Apunte | null> {
  return useRepositorioAgenda().obtener;
}

/** Todo lo apuntado. Al releer solo se abre lo que haya cambiado. */
export function useApuntes() {
  const repositorio = useRepositorioAgenda();
  const { usuarioId } = useSincronizacion();
  const cliente = useQueryClient();
  const queryKey = clavesDeAgenda.apuntes(usuarioId);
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
  const personas = usePersonas().data?.todos ?? NINGUNO;
  const predicaciones = usePredicaciones().data?.todos ?? NINGUNO;
  const lecturaDeEncuentros = useEncuentros().data;
  const encuentros = lecturaDeEncuentros?.todos ?? NINGUNO;
  const { eventos: deLaIglesia, sinCargar: sinEventos } =
    useEventosDeMisIglesias(repositorioIglesia);

  const suyos = apuntes.data?.apuntes ?? NINGUNO;
  return {
    hay: useMemo(
      () => ({
        apuntes: suyos,
        habitos,
        cumplidos,
        peticiones,
        acciones,
        eventos: deLaIglesia,
        personas,
        predicaciones,
        encuentros,
      }),
      [
        suyos,
        habitos,
        cumplidos,
        peticiones,
        acciones,
        deLaIglesia,
        personas,
        predicaciones,
        encuentros,
      ],
    ),
    ilegibles: (apuntes.data?.ilegibles ?? 0) + (lecturaDeEncuentros?.ilegibles ?? 0),
    cargando: apuntes.isPending,
    sinCargar: cargaFallida(apuntes),
    sinEventos,
  };
}

function useRefresco(): () => Promise<void> {
  const { usuarioId } = useSincronizacion();
  const cliente = useQueryClient();
  return () => cliente.invalidateQueries({ queryKey: clavesDeAgenda.todo(usuarioId) });
}

/** Cambia una cita y se lleva con ella lo que se habló, o se quiere hablar, ese día. */
function useConSusEncuentros() {
  const repositorio = useRepositorioAgenda();
  const donde = useDondeSeGuardan();
  return async <A extends Apunte | null>(
    { id, dia, alcance }: CualApunte & Pick<CambioDeCita, 'alcance'>,
    cambiar: () => Promise<A>,
  ): Promise<A> => {
    const antes = await repositorio.obtener(id);
    const ahora = await cambiar();
    if (antes !== null && ahora !== null) {
      const hoy = diaDe(new Date().toISOString());
      await seguirALaCita(donde, { antes, dia, alcance, ahora, hoy });
    }
    return ahora;
  };
}

export interface CambioDeApunte {
  readonly borrador: DesdeFormulario<BorradorApunte>;
  /** Si se cambia desde una de sus veces, cuál y a cuántas afecta. */
  readonly desde?: CualApunte & { readonly alcance: Alcance };
}

export function useGuardarApunte() {
  const repositorio = useRepositorioAgenda();
  const conSusEncuentros = useConSusEncuentros();
  const refrescar = useRefrescarEncuentros();
  return useMutation({
    scope: EN_FILA,
    mutationFn: ({ borrador, desde }: CambioDeApunte) =>
      desde === undefined
        ? guardarApunte(repositorio, borrador)
        : conSusEncuentros(desde, () => cambiarDesde(repositorio, desde, borrador, desde.alcance)),
    // Se espera: al volver, lo apuntado ya está en su sitio. También si falla a medias: se
    // enseña lo que haya quedado.
    onSettled: refrescar,
  });
}

export function useAlternarTarea() {
  const repositorio = useRepositorioAgenda();
  const refrescar = useRefresco();
  return useMutation({
    // De una en una: dos toques seguidos leerían los dos «sin hacer».
    scope: { id: 'agenda/hechas' },
    mutationFn: (cual: CualApunte) => alternarHecha(repositorio, cual),
    onSuccess: refrescar,
  });
}

export function usePasarA() {
  const repositorio = useRepositorioAgenda();
  const conSusEncuentros = useConSusEncuentros();
  const refrescar = useRefrescarEncuentros();
  return useMutation({
    scope: EN_FILA,
    mutationFn: ({ a, ...cual }: CualApunte & { readonly a: string }) =>
      conSusEncuentros({ ...cual, alcance: 'soloEste' }, () => pasarA(repositorio, cual, a)),
    onSettled: refrescar,
  });
}

export function useQuitarApunte() {
  const repositorio = useRepositorioAgenda();
  const refrescar = useRefresco();
  const olvidar = useOlvidarLoAMedias();
  return useMutation({
    mutationFn: async ({ alcance, ...cual }: CualApunte & { readonly alcance: Alcance }) => {
      await quitarApunte(repositorio, cual, alcance);
      // Si se repite y no se quita entero, lo de los demás días sigue valiendo.
      const queda = (await repositorio.obtener(cual.id)) !== null;
      await olvidar('agenda_items', (clave) => {
        const suyo = leerClaveDeFormulario(clave);
        if (suyo?.id !== cual.id) return false;
        return !queda || (alcance === 'soloEste' ? suyo.dia === cual.dia : suyo.dia >= cual.dia);
      });
    },
    onSuccess: refrescar,
  });
}
