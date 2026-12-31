// Puente entre las pantallas de la lectura en grupo y sus casos de uso.
//
// Lo de aquí es del servidor, no de este teléfono. Sin red se enseña lo último que se vio, y se
// dice que es de antes; lo que se intenta y no sale, falla a la vista.
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import {
  EN_FILA,
  useDondeSeGuardan,
  useRefrescarEncuentros,
} from '@modules/agenda/hooks/useEncuentros';
import { useRepositorioIglesia } from '@modules/iglesia/hooks/useIglesia';
import {
  insistiendo,
  siSePuede,
  useLoDelServidor,
  type LoDelServidor,
} from '@modules/sincronizacion/hooks/useLoDelServidor';
import { useSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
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
import { enElIdioma, todasEnElIdioma } from '../use-cases/guiaDelGrupo';
import {
  buscarPorCodigo,
  cambiarAnimo,
  decirDelObjetivo,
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
  type ObjetivoPorDecir,
  type Propuesta,
  type RitmoPorElegir,
  type Union,
} from '../use-cases/lecturaEnGrupo';
import {
  enviarPensamiento,
  hacerConUnPensamiento,
  verLoDeUnaLectura,
  type AccionSobreUnPensamiento,
  type LecturaPorMirar,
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

// ── Lo que se enseña ─────────────────────────────────────────────────────

/** Lo de los grupos. Que el servidor conteste también sirve para subir lo que faltaba. */
function useLoDelGrupo<T>(
  parametros: Omit<Parameters<typeof useLoDelServidor<T>>[0], 'noSabeDeEsto'>,
): LoDelServidor<T> {
  const { usuarioId } = useSincronizacion();
  const cliente = useQueryClient();
  return useLoDelServidor({
    ...parametros,
    noSabeDeEsto: (causa) => falloDeLectura(causa) === 'noDisponible',
    traer: async () => {
      const hay = await parametros.traer();
      // Ha vuelto la red: lo leído que no pudo subir se intenta ahora, y no dentro de un rato.
      // Quien pulsa «Reintentar» cuenta con que el grupo ya lo vea.
      void cliente.refetchQueries({
        queryKey: clavesDelGrupo.avance(usuarioId),
        type: 'active',
        predicate: ({ state }) => state.status === 'error',
      });
      return hay;
    },
  });
}

/** Las lecturas en las que se está, a las que se puede unir, y con quién empezar una. */
export function useLecturasDelGrupo(activo = true): LoDelServidor<LecturasDelGrupo> {
  const { usuarioId } = useSincronizacion();
  const fuentes = useFuentesDelGrupo();
  const guardado = useGrupoGuardado();
  const cliente = useQueryClient();
  const idioma = useTranslation().i18n.language;
  const lo = useLoDelGrupo({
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
  const { datos } = lo;
  return {
    ...lo,
    datos: useMemo(
      () => (datos === undefined ? undefined : todasEnElIdioma(datos, idioma)),
      [datos, idioma],
    ),
  };
}

/** Quién ha leído una, y qué se lleva cada cual. */
export function useLoDeUnaLectura(
  lectura: LecturaPorMirar | null,
  numero: number,
): LoDelServidor<LoDeUnaLectura> {
  const { usuarioId } = useSincronizacion();
  const fuentes = useFuentesDelGrupo();
  const guardado = useGrupoGuardado();
  const lecturaId = lectura?.id ?? '';
  return useLoDelGrupo({
    clave: clavesDelGrupo.una(usuarioId, lecturaId, numero),
    claveVista: clavesDelGrupo.unaVista(usuarioId, lecturaId, numero),
    traer: async (): Promise<LoDeUnaLectura> => {
      if (lectura === null) {
        return { hanLeido: [], pensamientos: [], ilegibles: 0, hanCumplido: [] };
      }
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
 * La clave lleva lo que hay leído y los objetivos cumplidos: marcar uno, o desmarcarlo, es otra
 * subida. Y al abrir la aplicación se compara siempre una vez, por si algo quedó a medias.
 */
export function useAvanceAlDia(activo = true): void {
  const { usuarioId } = useSincronizacion();
  const fuentes = useFuentesDelGrupo();
  const cliente = useQueryClient();
  const comparten = queComparten(useMisPlanes().data);
  const fechas = useFechasDeLectura().data;
  const leido = comparten.map(({ id, propio, objetivos = [] }) => [
    propio?.grupo?.id,
    (fechas?.get(id) ?? []).map(({ numero }) => numero),
    objetivos,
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
  const idioma = useTranslation().i18n.language;
  return useMutation({
    mutationFn: async (codigo: string): Promise<EncontradaPorCodigo> => {
      const hallada = await buscarPorCodigo(fuentes, codigo);
      return hallada.clase === 'encontrada'
        ? { ...hallada, lectura: enElIdioma(hallada.lectura, idioma) }
        : hallada;
    },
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

/** El objetivo de una semana. Se guarda en el plan y, si se comparte, de ahí sube al grupo. */
export function useDecirDelObjetivo() {
  const { usuarioId } = useSincronizacion();
  const { grupo, seguimiento } = useFuentesDelGrupo();
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: (objetivo: ObjetivoPorDecir) => decirDelObjetivo({ grupo, seguimiento }, objetivo),
    onSuccess: async (_, { loVeEl }) => {
      await cliente.invalidateQueries({ queryKey: clavesDePlanes.inscripciones(usuarioId) });
      // Ponerlo sube solo (`useAvanceAlDia`). Al quitarlo ya no está allí: que se vea.
      if (loVeEl === null) return;
      void cliente.invalidateQueries({ queryKey: clavesDelGrupo.una(usuarioId, loVeEl) });
    },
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
