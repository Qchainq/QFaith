// Puente entre las pantallas de la lectura en grupo y sus casos de uso.
//
// Lo de aquí es del servidor, no de este teléfono. Sin red se enseña lo último que se vio, y se
// dice que es de antes; lo que se intenta y no sale, falla a la vista.
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useCallback, useMemo } from 'react';

import {
  EN_FILA,
  useDondeSeGuardan,
  useRefrescarEncuentros,
} from '@modules/agenda/hooks/useEncuentros';
import { useRepositorioIglesia } from '@modules/iglesia/hooks/useIglesia';
import { useSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import { configuracion } from '@shared/constants/configuracion';
import { mensajeDeFallo, type CargaFallida } from '@shared/errores/fallos';
import { tokenAcceso } from '@shared/services/auth/servicioAutenticacion';
import { olvidarLoDeOtrasPersonas } from '@shared/services/contenido/loDeOtrasPersonas';
import {
  claveDeDominio,
  clavesDerivadas,
  parDeCompartir,
} from '@shared/services/keys/servicioClaves';
import {
  crearRepositorioLecturaEnGrupo,
  falloDeLectura,
  type FichaDeLectura,
} from '@shared/services/supabase/repositorioLecturaEnGrupo';
import { crearClienteRest } from '@shared/services/supabase/rest';

import type { AlguienDelGrupo, LecturasDelGrupo, LoDeUnaLectura } from '../models/loDelGrupo';
import type { Inscripcion } from '../models/plan';
import {
  crearRepositorioGrupoGuardado,
  type RepositorioGrupoGuardado,
} from '../repositories/repositorioGrupoGuardado';
import {
  buscarPorCodigo,
  cambiarAnimo,
  elegirRitmo,
  hacerEnLaLectura,
  ponerAlDiaLosPlanes,
  ponerAlDiaMiAvance,
  proponerLectura,
  quienesLeen,
  salirYBorrarElPlan,
  unirseALectura,
  verLecturas,
  type AccionSobreUnaLectura,
  type AnimoPorPoner,
  type EncontradaPorCodigo,
  type FuentesDelGrupo,
  type Propuesta,
  type RitmoPorElegir,
  type Union,
} from '../use-cases/lecturaEnGrupo';
import {
  enviarPensamiento,
  hacerConUnPensamiento,
  verLoDeUnaLectura,
  type AccionSobreUnPensamiento,
} from '../use-cases/pensamientosDelGrupo';
import { apuntarReunion, type ReunionDelGrupo } from '../use-cases/reunionDelGrupo';
import {
  clavesConsulta as clavesDePlanes,
  useFechasDeLectura,
  useMisPlanes,
  useRepositorioSeguimiento,
} from './usePlanes';

export const clavesDelGrupo = {
  todo: (usuarioId: string) => ['planes', 'grupo', usuarioId] as const,
  lista: (usuarioId: string) => ['planes', 'grupo', usuarioId, 'lista'] as const,
  /** Lo de una de las lecturas de un plan. Sin número, lo de todas las suyas. */
  una: (usuarioId: string, lecturaId: string, ...numero: readonly number[]) =>
    ['planes', 'grupo', usuarioId, 'una', lecturaId, ...numero] as const,
  /** Lo de todas. */
  unas: (usuarioId: string) => ['planes', 'grupo', usuarioId, 'una'] as const,
  quienes: (usuarioId: string, lecturaId: string) =>
    ['planes', 'grupo', usuarioId, 'quienes', lecturaId] as const,
  // Lo que se guardó en el teléfono va aparte: cambiar algo no lo deja viejo.
  listaVista: (usuarioId: string) => ['planes', 'grupo-visto', usuarioId, 'lista'] as const,
  unaVista: (usuarioId: string, lecturaId: string, numero: number) =>
    ['planes', 'grupo-visto', usuarioId, 'una', lecturaId, numero] as const,
  vistas: (usuarioId: string) => ['planes', 'grupo-visto', usuarioId, 'una'] as const,
  avance: (usuarioId: string) => ['planes', 'grupo-avance', usuarioId] as const,
};

// ── De dónde sale ────────────────────────────────────────────────────────

/** El servidor, la iglesia y los planes de este teléfono. */
export function useFuentesDelGrupo(): FuentesDelGrupo {
  const { usuarioId } = useSincronizacion();
  const iglesia = useRepositorioIglesia();
  const seguimiento = useRepositorioSeguimiento();
  return useMemo(
    () => ({
      grupo: crearRepositorioLecturaEnGrupo(
        crearClienteRest({ proveerToken: async () => tokenAcceso(usuarioId) }),
      ),
      iglesia,
      seguimiento,
    }),
    [usuarioId, iglesia, seguimiento],
  );
}

function useGrupoGuardado(): RepositorioGrupoGuardado {
  const { almacen, usuarioId } = useSincronizacion();
  return useMemo(
    () =>
      crearRepositorioGrupoGuardado({
        almacen,
        usuarioId,
        clavePlanes: () => claveDeDominio('planes'),
        claveHash: () => clavesDerivadas().claveHash,
      }),
    [almacen, usuarioId],
  );
}

/** Se vuelve a probar sola mientras falle: nadie avisa de que ha vuelto la conexión. */
const insistiendo = ({ state }: { readonly state: { readonly status: string } }): number | false =>
  state.status === 'error' ? configuracion.sincronizacion.intervaloMs : false;

/** Que no se pueda guardar la copia no impide enseñar lo que ha llegado. */
const siSePuede = async (guardar: Promise<unknown>): Promise<void> => {
  await guardar.catch(() => undefined);
};

// ── Lo que se enseña ─────────────────────────────────────────────────────

export interface LoDelServidor<T> {
  /** Lo de ahora o, si no ha llegado, lo último que se vio. */
  readonly datos: T | undefined;
  readonly cargando: boolean;
  /** No hay nada que enseñar, ni de ahora ni de antes. */
  readonly sinCargar: CargaFallida | null;
  /** Lo que se ve es de otro rato: ahora mismo no se ha podido traer. */
  readonly deAntes: boolean;
  /** Es lo que hay ahora: de lo que no esté se puede decir que ya no está. */
  readonly alDia: boolean;
  /** El servidor todavía no sabe de lecturas en grupo. */
  readonly noDisponible: boolean;
  readonly alReintentar: () => void;
}

/** Lo que contesta el servidor y, mientras no conteste, lo que se guardó la última vez. */
function useLoDelServidor<T>(parametros: {
  readonly clave: readonly unknown[];
  readonly claveVista: readonly unknown[];
  readonly traer: () => Promise<T>;
  readonly vista: () => Promise<T | null>;
  readonly activo?: boolean;
}): LoDelServidor<T> {
  const { activo = true } = parametros;
  const { usuarioId } = useSincronizacion();
  const cliente = useQueryClient();
  const ahora = useQuery({
    queryKey: parametros.clave,
    queryFn: async (): Promise<{ readonly hay: T | null }> => {
      try {
        const hay = await parametros.traer();
        // Si contesta es que ha vuelto la red: lo leído que no pudo subir se intenta ahora, y no
        // dentro de un rato. Quien pulsa «Reintentar» cuenta con que el grupo ya lo vea.
        void cliente.refetchQueries({
          queryKey: clavesDelGrupo.avance(usuarioId),
          type: 'active',
          predicate: ({ state }) => state.status === 'error',
        });
        return { hay };
      } catch (causa) {
        // No es un fallo de ahora, que insistiendo pueda pasarse: el servidor no sabe de esto.
        if (falloDeLectura(causa) === 'noDisponible') return { hay: null };
        throw causa;
      }
    },
    enabled: activo,
    // Es de más gente, y cambia sin que aquí se haga nada: al entrar se mira otra vez.
    staleTime: 0,
    refetchInterval: insistiendo,
  });
  const vista = useQuery({
    queryKey: parametros.claveVista,
    queryFn: parametros.vista,
    enabled: activo && (ahora.data?.hay ?? null) === null,
    staleTime: 0,
  });
  const noDisponible = ahora.data !== undefined && ahora.data.hay === null;
  const datos = ahora.data?.hay ?? vista.data ?? undefined;
  const { refetch } = ahora;
  const alReintentar = useCallback((): void => void refetch(), [refetch]);
  return {
    datos,
    cargando: datos === undefined && !noDisponible && (!ahora.isError || vista.isPending),
    sinCargar:
      datos === undefined && ahora.isError && !vista.isPending
        ? { error: mensajeDeFallo(ahora.error, 'errores.cargar'), alReintentar }
        : null,
    deAntes: datos !== undefined && (ahora.isError || noDisponible),
    alDia: !noDisponible && ahora.isSuccess,
    noDisponible,
    alReintentar,
  };
}

/** Las lecturas en las que se está, a las que se puede unir, y con quién empezar una. */
export function useLecturasDelGrupo(activo = true): LoDelServidor<LecturasDelGrupo> {
  const { usuarioId } = useSincronizacion();
  const fuentes = useFuentesDelGrupo();
  const guardado = useGrupoGuardado();
  const cliente = useQueryClient();
  return useLoDelServidor({
    clave: clavesDelGrupo.lista(usuarioId),
    claveVista: clavesDelGrupo.listaVista(usuarioId),
    traer: async () => {
      const lista = await verLecturas(fuentes, usuarioId);
      await siSePuede(guardado.guardarLista(lista));
      // Un descanso cambia lo que toca hoy, y eso lo sabe cada plan.
      if (await ponerAlDiaLosPlanes(fuentes.seguimiento, lista.lecturas)) {
        void cliente.invalidateQueries({ queryKey: clavesDePlanes.inscripciones(usuarioId) });
      }
      return lista;
    },
    vista: guardado.leerLista,
    activo,
  });
}

/** Quién ha leído una, y qué se lleva cada cual. */
export function useLoDeUnaLectura(
  lectura: Pick<FichaDeLectura, 'id' | 'iglesiaId'> | null,
  numero: number,
): LoDelServidor<LoDeUnaLectura> {
  const { usuarioId } = useSincronizacion();
  const fuentes = useFuentesDelGrupo();
  const guardado = useGrupoGuardado();
  const lecturaId = lectura?.id ?? '';
  return useLoDelServidor({
    clave: clavesDelGrupo.una(usuarioId, lecturaId, numero),
    claveVista: clavesDelGrupo.unaVista(usuarioId, lecturaId, numero),
    traer: async (): Promise<LoDeUnaLectura> => {
      if (lectura === null) return { hanLeido: [], pensamientos: [], ilegibles: 0 };
      const lo = await verLoDeUnaLectura(fuentes, lectura, numero, usuarioId, parDeCompartir);
      await siSePuede(guardado.guardarUna({ lecturaId, numero }, lo));
      return lo;
    },
    vista: () => guardado.leerUna({ lecturaId, numero }),
    activo: lectura !== null,
  });
}

/** Quiénes participan. No se guarda: es para mirarlo, no para tenerlo. */
export function useQuienesLeen(lectura: Pick<FichaDeLectura, 'id' | 'iglesiaId'>, activo = true) {
  const { usuarioId } = useSincronizacion();
  const fuentes = useFuentesDelGrupo();
  return useQuery<readonly AlguienDelGrupo[]>({
    queryKey: clavesDelGrupo.quienes(usuarioId, lectura.id),
    queryFn: () => quienesLeen(fuentes, lectura, usuarioId),
    enabled: activo,
    staleTime: 0,
  });
}

// ── Lo leído, para el grupo ──────────────────────────────────────────────

/** Los planes en los que se comparte el avance. */
const queComparten = (mios: readonly Inscripcion[] | undefined): readonly Inscripcion[] =>
  (mios ?? []).filter(({ propio }) => propio?.grupo?.comparto === true);

/**
 * Sube lo que se ha leído a los grupos en los que se comparte. No enseña nada.
 *
 * La clave lleva lo que hay leído: marcar una, o desmarcarla, es otra subida. Y al abrir la
 * aplicación se compara siempre una vez, por si algo quedó a medias.
 */
export function useAvanceAlDia(activo = true): void {
  const { usuarioId } = useSincronizacion();
  const fuentes = useFuentesDelGrupo();
  const cliente = useQueryClient();
  const comparten = queComparten(useMisPlanes().data);
  const fechas = useFechasDeLectura().data;
  const leido = comparten.map(({ id, propio }) => [
    propio?.grupo?.id,
    (fechas?.get(id) ?? []).map(({ numero }) => numero),
  ]);
  useQuery({
    queryKey: [...clavesDelGrupo.avance(usuarioId), leido],
    queryFn: async () => {
      await ponerAlDiaMiAvance(fuentes, usuarioId);
      for (const [lecturaId] of leido) {
        void cliente.invalidateQueries({
          queryKey: clavesDelGrupo.una(usuarioId, String(lecturaId)),
        });
      }
      return true;
    },
    enabled: activo && comparten.length > 0 && fechas !== undefined,
    staleTime: Infinity,
    refetchInterval: insistiendo,
  });
}

// ── Lo que se hace ───────────────────────────────────────────────────────

/**
 * Trae otra vez lo que haya cambiado, aquí y allí.
 *
 * Si ha salido bien se espera: la pantalla abre enseguida lo que se acaba de cambiar. Si ha
 * fallado no, que sin red tardaría en rendirse y no se diría que algo ha ido mal.
 */
const alTerminar =
  (cliente: QueryClient, usuarioId: string) =>
  (_: unknown, causa: unknown): Promise<unknown> | undefined => {
    const trayendo = Promise.all([
      cliente.invalidateQueries({ queryKey: clavesDePlanes.inscripciones(usuarioId) }),
      cliente.invalidateQueries({ queryKey: clavesDelGrupo.todo(usuarioId) }),
    ]);
    return causa === null ? trayendo : undefined;
  };

function useAccion<P, R>(accion: (fuentes: FuentesDelGrupo, parametros: P) => Promise<R>) {
  const { usuarioId } = useSincronizacion();
  const fuentes = useFuentesDelGrupo();
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: (parametros: P) => accion(fuentes, parametros),
    onSettled: alTerminar(cliente, usuarioId),
  });
}

/** Lo que hay detrás de un código. Solo mira: no une a nadie. */
export function useBuscarPorCodigo() {
  const fuentes = useFuentesDelGrupo();
  return useMutation({
    mutationFn: (codigo: string): Promise<EncontradaPorCodigo> => buscarPorCodigo(fuentes, codigo),
  });
}

export const useProponerLectura = () =>
  useAccion((fuentes, propuesta: Propuesta) => proponerLectura(fuentes, propuesta));

export const useUnirseALectura = () =>
  useAccion((fuentes, union: Union) => unirseALectura(fuentes, union));

export function useHacerEnLaLectura(lecturaId: string) {
  const { usuarioId } = useSincronizacion();
  return useAccion((fuentes, accion: AccionSobreUnaLectura) =>
    hacerEnLaLectura(fuentes, usuarioId, lecturaId, accion),
  );
}

/** Borra el plan y, con él, sale de la lectura. Hace falta red para lo segundo. */
export const useSalirYBorrarElPlan = () =>
  useAccion((fuentes, plan: { readonly inscripcionId: string; readonly lecturaId: string }) =>
    salirYBorrarElPlan(fuentes, plan),
  );

export function useEnviarPensamiento(lecturaId: string, numero: number) {
  const { usuarioId } = useSincronizacion();
  return useAccion((fuentes, escrito: { readonly texto: string; readonly aSabiendas: boolean }) =>
    enviarPensamiento(fuentes, { lecturaId, numero, ...escrito, usuarioId }),
  );
}

export function useHacerConUnPensamiento(lecturaId: string) {
  const { almacen, usuarioId } = useSincronizacion();
  const cliente = useQueryClient();
  return useAccion(async (fuentes, accion: AccionSobreUnPensamiento) => {
    await hacerConUnPensamiento(fuentes, lecturaId, accion);
    const yaNoSeRecibe =
      accion.hacer === 'dejarDeRecibir' || (accion.hacer === 'avisar' && accion.dejarDeRecibir);
    if (!yaNoSeRecibe) return;
    // También en las demás lecturas, que sin red se seguirían viendo como estaban.
    await olvidarLoDeOtrasPersonas(almacen);
    cliente.removeQueries({ queryKey: clavesDelGrupo.vistas(usuarioId), type: 'inactive' });
    cliente.removeQueries({ queryKey: clavesDelGrupo.unas(usuarioId), type: 'inactive' });
  });
}

/** Ir con el grupo, o seguir a otro ritmo. Se queda en el plan: también sin conexión. */
export function useElegirRitmo() {
  const { usuarioId } = useSincronizacion();
  const seguimiento = useRepositorioSeguimiento();
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: (ritmo: RitmoPorElegir) => elegirRitmo(seguimiento, ritmo),
    onSettled: () =>
      cliente.invalidateQueries({ queryKey: clavesDePlanes.inscripciones(usuarioId) }),
  });
}

/** El ánimo se guarda con lo leído, y de ahí sube cuando se pueda. */
export function useCambiarAnimo() {
  const { usuarioId } = useSincronizacion();
  const { grupo, seguimiento } = useFuentesDelGrupo();
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: (animo: AnimoPorPoner) => cambiarAnimo({ grupo, seguimiento }, animo),
    onSuccess: async () => {
      await cliente.invalidateQueries({ queryKey: clavesDePlanes.inscripciones(usuarioId) });
      // No se espera: lo que se ha elegido ya está puesto, y sin red tardaría en rendirse.
      void cliente.invalidateQueries({ queryKey: clavesDelGrupo.avance(usuarioId) });
    },
  });
}

/** Apunta la reunión en la agenda de quien la prepara. Funciona sin conexión. */
export function useApuntarReunion() {
  const donde = useDondeSeGuardan();
  const refrescar = useRefrescarEncuentros();
  return useMutation({
    scope: EN_FILA,
    mutationFn: (reunion: ReunionDelGrupo) => apuntarReunion(donde, reunion),
    onSettled: refrescar,
  });
}
