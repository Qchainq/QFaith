// Puente entre las pantallas de la agenda y los casos de uso.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { useOlvidarLoAMedias } from '@modules/borradores/hooks/useBorradores';
import { useFinanzas } from '@modules/finanzas/hooks/useFinanzas';
import type { Vez } from '@modules/finanzas/use-cases/pagos';
import { useCumplidos, useHabitos } from '@modules/habitos/hooks/useHabitos';
import { useEventosDeMisIglesias } from '@modules/iglesia/hooks/useIglesia';
import { usePeticionesConAviso } from '@modules/oracion/hooks/useOracion';
import { usePersonas } from '@modules/personas/hooks/usePersonas';
import { usePlanesConRecorrido, usePonerPractica } from '@modules/planes/hooks/usePlanes';
import { diaDeClave } from '@modules/planes/models/plan';
import { usePredicaciones } from '@modules/predicaciones/hooks/usePredicaciones';
import { useAcciones } from '@modules/sermones/hooks/useSermones';
import { useSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import type { DesdeFormulario } from '@shared/database/tipos';
import { cargaFallida, type CargaFallida } from '@shared/errores/fallos';
import { diaDe } from '@shared/i18n/fechas';
import type { RepositorioIglesia } from '@shared/services/supabase/repositorioIglesia';

import { seRepite, type Apunte, type BorradorApunte } from '../models/apunte';
import { leerClaveDeFormulario } from '../models/clave';
import type { LecturaAgenda } from '../repositories/repositorioAgenda';
import {
  alternarHecha,
  cambiarDesde,
  esDeLosSiguientes,
  guardarApunte,
  marcarLaAccion,
  pasarA,
  ponerDeNuevo,
  quitarApunte,
  type Alcance,
  type CualApunte,
  type Quitado,
} from '../use-cases/gestionAgenda';
import { seguirALaCita, type CambioDeCita } from '../use-cases/gestionEncuentros';
import type { LoQueHay, LoQueSePaga } from '../use-cases/reunirDias';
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
  /** Ya se sabe qué hábitos hay y qué días se hicieron. Si no se han podido leer, es que no. */
  readonly conHabitos: boolean;
  /** Hay una iglesia y no se han podido traer sus eventos. */
  readonly sinEventos: CargaFallida | null;
}

const NINGUNO: readonly never[] = [];

/** Lo que hay que pagar, dicho sin cifras. Con las finanzas bajo llave, tampoco a quién. */
function useLoQueSePaga(): LoQueSePaga | undefined {
  const { t } = useTranslation();
  const { mias } = useFinanzas();
  return useMemo(() => {
    if (mias === null) return undefined;
    const { finanzas, libro } = mias;
    const comoSeLlama = ({ compromiso: { de, nombre } }: Vez): string => {
      if (finanzas.ajustes.conLlave) return t('agenda.pago.reservado');
      return de === 'aporte' ? t('agenda.pago.apartar', { nombre }) : nombre;
    };
    return { finanzas, libro, comoSeLlama };
  }, [mias, t]);
}

/**
 * Lo que hay en la agenda y lo que tiene día en los demás sitios.
 *
 * @param hoy El de la pantalla, que sabe cuándo cambia: lo que toca leer depende de él.
 */
export function useAgenda(hoy: string, repositorioIglesia?: RepositorioIglesia): AgendaEntera {
  const apuntes = useApuntes();
  const { data: deHabitos } = useHabitos();
  const habitos = deHabitos?.habitos ?? NINGUNO;
  const cumplidos = useCumplidos(habitos);
  const planes = usePlanesConRecorrido(hoy).datos ?? NINGUNO;
  const peticiones = usePeticionesConAviso().data ?? NINGUNO;
  const acciones = useAcciones().data ?? NINGUNO;
  const personas = usePersonas().data?.todos ?? NINGUNO;
  const predicaciones = usePredicaciones().data?.todos ?? NINGUNO;
  const lecturaDeEncuentros = useEncuentros().data;
  const encuentros = lecturaDeEncuentros?.todos ?? NINGUNO;
  const pagos = useLoQueSePaga();
  const { eventos: deLaIglesia, sinCargar: sinEventos } =
    useEventosDeMisIglesias(repositorioIglesia);

  const suyos = apuntes.data?.apuntes ?? NINGUNO;
  return {
    hay: useMemo(
      () => ({
        apuntes: suyos,
        habitos,
        cumplidos,
        planes,
        peticiones,
        acciones,
        eventos: deLaIglesia,
        personas,
        predicaciones,
        encuentros,
        ...(pagos === undefined ? {} : { pagos }),
      }),
      [
        suyos,
        habitos,
        cumplidos,
        planes,
        peticiones,
        acciones,
        deLaIglesia,
        personas,
        predicaciones,
        encuentros,
        pagos,
      ],
    ),
    ilegibles: (apuntes.data?.ilegibles ?? 0) + (lecturaDeEncuentros?.ilegibles ?? 0),
    cargando: apuntes.isPending,
    sinCargar: cargaFallida(apuntes),
    conHabitos: deHabitos !== undefined && habitos.every(({ id }) => cumplidos.has(id)),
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
    cambiar: (enEste: string) => Promise<A>,
  ): Promise<A> => {
    // El mismo para las dos cosas, también si en medio dan las doce.
    const enEste = new Date().toISOString();
    const antes = await repositorio.obtener(id);
    const ahora = await cambiar(enEste);
    if (antes !== null && ahora !== null) {
      await seguirALaCita(donde, { antes, dia, alcance, ahora, hoy: diaDe(enEste) });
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
        : conSusEncuentros(desde, (enEste) =>
            cambiarDesde(repositorio, desde, borrador, desde.alcance, enEste),
          ),
    // Se espera: al volver, lo apuntado ya está en su sitio. También si falla a medias: se
    // enseña lo que haya quedado.
    onSettled: refrescar,
  });
}

export function useAlternarTarea() {
  const repositorio = useRepositorioAgenda();
  const refrescar = useRefresco();
  const practica = usePonerPractica();
  /** Si era la acción de un día de un plan, allí también queda dicho. */
  const decirloEnElPlan = async (tarea: Apunte | null): Promise<void> => {
    if (tarea?.accionDe === undefined || seRepite(tarea)) return;
    await practica
      .mutateAsync({
        ...diaDeClave(tarea.accionDe),
        practica: tarea.completadaEn === null ? 'propuesta' : 'hecha',
      })
      // El plan se pudo borrar. La tarea es suya, y ya está marcada.
      .catch(() => undefined);
  };
  return useMutation({
    // De una en una: dos toques seguidos leerían los dos «sin hacer».
    scope: { id: 'agenda/hechas' },
    mutationFn: async (cual: CualApunte) => {
      const tarea = await alternarHecha(repositorio, cual);
      await decirloEnElPlan(tarea);
      return tarea;
    },
    onSuccess: refrescar,
  });
}

/** Lo que se dice en un plan de la acción de un día, dicho también en su tarea, si la hay. */
export function useMarcarLaAccion() {
  const repositorio = useRepositorioAgenda();
  const { usuarioId } = useSincronizacion();
  const cliente = useQueryClient();
  const refrescar = useRefresco();
  return async (cual: { readonly accionDe: string; readonly hecha: boolean }): Promise<void> => {
    const { apuntes } = await repositorio.leer(
      cliente.getQueryData<LecturaAgenda>(clavesDeAgenda.apuntes(usuarioId)),
    );
    if (await marcarLaAccion(repositorio, apuntes, cual)) await refrescar();
  };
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
      const ahora = new Date().toISOString();
      const quitado = await quitarApunte(repositorio, cual, alcance, ahora);
      // Si se repite y no se quita entero, lo de los demás días sigue valiendo.
      const queda = quitado !== null && !quitado.entera;
      await olvidar('agenda_items', (clave) => {
        const suyo = leerClaveDeFormulario(clave);
        if (suyo?.id !== cual.id) return false;
        if (!queda) return true;
        return alcance === 'soloEste'
          ? suyo.dia === cual.dia
          : esDeLosSiguientes(suyo.dia, cual.dia, diaDe(ahora));
      });
      return quitado;
    },
    onSuccess: refrescar,
  });
}

/** Deshace lo último que se quitó de algo que se repite. */
export function usePonerDeNuevo() {
  const repositorio = useRepositorioAgenda();
  const refrescar = useRefresco();
  return useMutation({
    mutationFn: (quitado: Quitado) => ponerDeNuevo(repositorio, quitado),
    onSuccess: refrescar,
  });
}
