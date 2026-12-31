// Puente entre las pantallas de planes y los dos repositorios.
//
// El módulo tiene dos fuentes con vidas distintas y conviene que la caché lo
// refleje: el catálogo cambia cuando QFaith publica algo, y el seguimiento
// cambia cada vez que alguien lee un día. Mezclarlos en una sola clave haría
// que marcar un día recargara el catálogo entero.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { useSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import { configuracion } from '@shared/constants/configuracion';
import type { DesdeFormulario } from '@shared/database/tipos';
import { cargaFallida, type CargaFallida } from '@shared/errores/fallos';
import { claveDeDominio, clavesDerivadas } from '@shared/services/keys/servicioClaves';
import { tokenAcceso } from '@shared/services/auth/servicioAutenticacion';
import { crearClienteRest } from '@shared/services/supabase/rest';

import { numeroDePlan, planDeLaCasa, planesDeLaCasa } from '../contenido/planesDeLaCasa';
import type { Practica } from '../models/guia';
import {
  diaDeClave,
  type DiaCompletado,
  type DiaPlan,
  type Inscripcion,
  type Plan,
} from '../models/plan';
import { aMedida, type AjustesDePlan, type DelGrupo, type PlanPropio } from '../models/planPropio';
import {
  crearRepositorioCatalogoPlanes,
  type RepositorioCatalogoPlanes,
} from '../repositories/repositorioCatalogoPlanes';
import {
  crearRepositorioPlanesGuardados,
  type RepositorioPlanesGuardados,
} from '../repositories/repositorioPlanesGuardados';
import {
  crearRepositorioSeguimiento,
  type CambiosDePlan,
  type DiaPorCompletar,
  type PasajePorMarcar,
  type ReflexionReescrita,
  type RepositorioSeguimiento,
} from '../repositories/repositorioSeguimiento';
import { conLosPropios, type PlanConDias } from '../use-cases/planDesdeLecturas';
import { empezarPlan } from '../use-cases/planGuiado';
import {
  loQueLlevas,
  recorridoDe,
  type LoQueLlevas,
  type PlanConRecorrido,
} from '../use-cases/recorrido';
import { hayQueBajarlo, traerPlanes } from '../use-cases/traerPlanes';

export const clavesConsulta = {
  catalogo: (idioma: string) => ['planes', 'catalogo', idioma] as const,
  diasDelCatalogo: (planId: string) => ['planes', 'catalogo', 'dias', planId] as const,
  inscripciones: (usuarioId: string) => ['planes', 'mios', usuarioId] as const,
  leidos: (usuarioId: string) => ['planes', 'mios', usuarioId, 'leidos'] as const,
  fechas: (usuarioId: string) => ['planes', 'mios', usuarioId, 'fechas'] as const,
  deAhora: (usuarioId: string, claves: readonly string[]) =>
    ['planes', 'mios', usuarioId, 'deAhora', claves] as const,
  dias: (usuarioId: string, inscripcionId: string) =>
    ['planes', 'mios', usuarioId, 'dias', inscripcionId] as const,
  guardados: (usuarioId: string) => ['planes', 'guardados', usuarioId] as const,
  descarga: (usuarioId: string, ids: readonly string[]) =>
    ['planes', 'descarga', usuarioId, ids] as const,
};

export function useCatalogoPlanes(): RepositorioCatalogoPlanes {
  return useMemo(
    () => crearRepositorioCatalogoPlanes(crearClienteRest({ proveerToken: tokenAcceso })),
    [],
  );
}

export function useRepositorioSeguimiento(): RepositorioSeguimiento {
  const { motor, almacen, usuarioId } = useSincronizacion();

  return useMemo(
    () =>
      crearRepositorioSeguimiento({
        motor,
        almacen,
        usuarioId,
        clavePlanes: () => claveDeDominio('planes'),
        claveHash: () => clavesDerivadas().claveHash,
      }),
    [motor, almacen, usuarioId],
  );
}

/** Lo publicado cambia de tarde en tarde: pedirlo en cada vuelta gastaría datos para nada. */
const LO_PUBLICADO_DURA = 15 * 60 * 1000;

/**
 * Los planes que se pueden empezar: los de la casa, que están siempre, y detrás los que publiquen
 * otros, como una iglesia.
 *
 * Que esos no lleguen no se dice: sin conexión no falta nada de lo que se conoce, y de uno que
 * no se ha visto nunca no hay nada que echar de menos.
 */
export function usePlanesDisponibles(idioma: string): readonly Plan[] {
  const catalogo = useCatalogoPlanes();
  const { data: publicados } = useQuery({
    queryKey: clavesConsulta.catalogo(idioma),
    queryFn: () => catalogo.planes(idioma),
    staleTime: LO_PUBLICADO_DURA,
  });
  return useMemo(
    () => [
      ...planesDeLaCasa(idioma),
      // Los primeros de la casa se publicaron también en el servidor.
      ...(publicados ?? []).filter(({ id }) => numeroDePlan(id) === null),
    ],
    [idioma, publicados],
  );
}

/**
 * Los días de un plan que todavía no se sigue. Los de la casa están al momento; los de otros se
 * piden. `undefined` mientras no se sepan.
 */
export function useDiasDelPlan(planId: string, idioma: string): readonly DiaPlan[] | undefined {
  const catalogo = useCatalogoPlanes();
  const guia = numeroDePlan(planId);
  const { data } = useQuery({
    queryKey: clavesConsulta.diasDelCatalogo(planId),
    queryFn: () => catalogo.dias(planId),
    enabled: guia === null,
    staleTime: LO_PUBLICADO_DURA,
  });
  return guia === null ? data : planDeLaCasa(guia, idioma)?.dias;
}

export function useMisPlanes() {
  const repositorio = useRepositorioSeguimiento();
  const { usuarioId } = useSincronizacion();

  return useQuery({
    queryKey: clavesConsulta.inscripciones(usuarioId),
    queryFn: () => repositorio.inscripciones(),
  });
}

function useRepositorioGuardados(): RepositorioPlanesGuardados {
  const { almacen, usuarioId } = useSincronizacion();

  return useMemo(
    () =>
      crearRepositorioPlanesGuardados({
        almacen,
        usuarioId,
        clavePlanes: () => claveDeDominio('planes'),
        claveHash: () => clavesDerivadas().claveHash,
      }),
    [almacen, usuarioId],
  );
}

/** Lo que hace falta saber de los planes guardados para enseñarlos. */
export interface PlanesEnElTelefono {
  readonly data: ReadonlyMap<string, PlanConDias> | undefined;
  readonly isPending: boolean;
  readonly isLoadingError: boolean;
  readonly error: unknown;
  readonly refetch: () => unknown;
}

/**
 * Los planes que ya están en el teléfono, con todos sus días, por `Inscripcion.planId`.
 *
 * Los del catálogo son una copia bajada. Los hechos a medida salen de su inscripción, y aquí
 * van con los demás.
 */
export function usePlanesGuardados(): PlanesEnElTelefono {
  const { t, i18n } = useTranslation();
  const guardados = useRepositorioGuardados();
  const { usuarioId } = useSincronizacion();
  const mios = useMisPlanes().data;

  const { data, isPending, isLoadingError, error, refetch } = useQuery({
    queryKey: clavesConsulta.guardados(usuarioId),
    queryFn: () => guardados.listar(),
  });
  return {
    data: useMemo(
      () => (data === undefined ? undefined : conLosPropios(t, i18n.language, data, mios ?? [])),
      [data, mios, t, i18n.language],
    ),
    isPending,
    isLoadingError,
    error,
    refetch,
  };
}

/**
 * Baja al teléfono los planes que se siguen y aún no están en él.
 *
 * Con todo ya aquí no pide nada: solo mira lo que hay. Lo que se lee es siempre
 * `usePlanesGuardados`; esto dice si aún está llegando o si no ha podido.
 */
export function useTraerMisPlanes(activo = true) {
  const catalogo = useCatalogoPlanes();
  const guardados = useRepositorioGuardados();
  const { usuarioId } = useSincronizacion();
  const cliente = useQueryClient();
  // Los hechos a medida y los de la casa ya están aquí enteros.
  const inscripciones = (useMisPlanes().data ?? []).filter(hayQueBajarlo);
  // En la clave, para que empezar otro sea otra descarga: su espera y su fallo no
  // se confunden con los de los que ya estaban.
  const ids = [...new Set(inscripciones.map(({ planId }) => planId))].sort();

  return useQuery({
    queryKey: clavesConsulta.descarga(usuarioId, ids),
    queryFn: async () => {
      try {
        await traerPlanes({ inscripciones, catalogo, guardados });
        return true;
      } finally {
        // También si falló: alguno pudo llegar.
        await cliente.invalidateQueries({ queryKey: clavesConsulta.guardados(usuarioId) });
      }
    },
    enabled: activo && ids.length > 0,
    // Solo mientras falte algo. Nadie avisa de que ha vuelto la conexión.
    refetchInterval: ({ state }) =>
      state.status === 'error' ? configuracion.sincronizacion.intervaloMs : false,
  });
}

/**
 * Días leídos de cada plan, todos de una vez.
 *
 * Una sola consulta para toda la lista: pedirlo por inscripción sería una
 * consulta por fila en pantalla.
 */
export function useDiasLeidos() {
  const repositorio = useRepositorioSeguimiento();
  const { usuarioId } = useSincronizacion();

  return useQuery({
    queryKey: clavesConsulta.leidos(usuarioId),
    queryFn: () => repositorio.leidosPorInscripcion(),
  });
}

/** Qué días se leyó de cada plan, sin abrir ninguno. */
export function useFechasDeLectura() {
  const repositorio = useRepositorioSeguimiento();
  const { usuarioId } = useSincronizacion();

  return useQuery({
    queryKey: clavesConsulta.fechas(usuarioId),
    queryFn: () => repositorio.fechasDeLectura(),
  });
}

/** Lo que se lee por pantalla: está, se está leyendo, o no se ha podido. */
export interface LoLeido<T> {
  readonly datos: T | undefined;
  readonly cargando: boolean;
  readonly sinCargar: CargaFallida | null;
}

/**
 * Los planes que se siguen y los que se siguieron, cada uno con su recorrido. Para Inicio y
 * para la agenda, con `lecturasParaElDia`.
 *
 * El que todavía no ha bajado, o no se puede abrir, no está.
 *
 * @param hoy El día del teléfono, `AAAA-MM-DD`: el de la pantalla, que sabe cuándo cambia.
 */
export function usePlanesConRecorrido(hoy: string): LoLeido<readonly PlanConRecorrido[]> {
  const mios = useMisPlanes();
  const guardados = usePlanesGuardados();
  const fechas = useFechasDeLectura();

  const datos = useMemo(() => {
    const [planes, dias] = [guardados.data, fechas.data];
    if (mios.data === undefined || planes === undefined || dias === undefined) return undefined;
    return mios.data.flatMap((inscripcion): readonly PlanConRecorrido[] => {
      const plan = planes.get(inscripcion.planId);
      return plan === undefined
        ? []
        : [
            {
              ...plan,
              inscripcion,
              recorrido: recorridoDe({
                inscripcion,
                total: plan.plan.dias,
                dias: dias.get(inscripcion.id) ?? [],
                hoy,
              }),
            },
          ];
    });
  }, [mios.data, guardados.data, fechas.data, hoy]);

  return {
    datos,
    cargando: datos === undefined,
    sinCargar: cargaFallida(mios, guardados, fechas),
  };
}

/** Un plan por dentro. */
export interface PlanPorDentro extends PlanConRecorrido {
  /** Lo que hay de cada día: lo leído, lo que está a medias y lo que se escribió. */
  readonly delUsuario: readonly DiaCompletado[];
  /** `null` en los que vienen escritos, donde un día puede ser solo unos versículos. */
  readonly lleva: LoQueLlevas | null;
}

/** Todo lo de un plan. `datos` es `null` si ya no está, o si todavía no se puede enseñar. */
export function usePlanPorDentro(
  inscripcionId: string,
  hoy: string,
): LoLeido<PlanPorDentro | null> {
  const repositorio = useRepositorioSeguimiento();
  const { usuarioId } = useSincronizacion();
  const mios = useMisPlanes();
  const guardados = usePlanesGuardados();
  const dias = useQuery({
    queryKey: clavesConsulta.dias(usuarioId, inscripcionId),
    queryFn: () => repositorio.diasDe(inscripcionId),
  });

  const datos = useMemo(() => {
    const [planes, delUsuario] = [guardados.data, dias.data];
    if (mios.data === undefined || planes === undefined || delUsuario === undefined) {
      return undefined;
    }
    const inscripcion = mios.data.find(({ id }) => id === inscripcionId);
    const plan = inscripcion && planes.get(inscripcion.planId);
    if (inscripcion === undefined || plan === undefined) return null;
    const propio = aMedida(inscripcion);
    return {
      ...plan,
      inscripcion,
      delUsuario,
      recorrido: recorridoDe({ inscripcion, total: plan.plan.dias, dias: delUsuario, hoy }),
      lleva: propio === null ? null : loQueLlevas(propio.lecturas, delUsuario),
    };
  }, [mios.data, guardados.data, dias.data, inscripcionId, hoy]);

  return {
    datos,
    cargando: datos === undefined,
    sinCargar: cargaFallida(mios, guardados, dias),
  };
}

/** Lo de un día de un plan, por la clave de su formulario, y con qué identificador se guarda. */
export function useBuscarDia(): {
  readonly buscar: (clave: string) => Promise<DiaCompletado | null>;
  readonly idDe: (clave: string) => string;
} {
  const { elDia, idDelDia } = useRepositorioSeguimiento();
  return useMemo(
    () => ({
      buscar: (clave) => {
        const { inscripcionId, numero } = diaDeClave(clave);
        return elDia(inscripcionId, numero);
      },
      idDe: (clave) => {
        const { inscripcionId, numero } = diaDeClave(clave);
        return idDelDia(inscripcionId, numero);
      },
    }),
    [elDia, idDelDia],
  );
}

/** Una inscripción, para cambiarla: siempre la de ahora mismo. */
export function useBuscarPlan(): (inscripcionId: string) => Promise<Inscripcion | null> {
  return useRepositorioSeguimiento().obtener;
}

/**
 * Una acción sobre lo propio.
 *
 * Al acabar se espera a que lo que se lee esté al día: la pantalla suele abrir enseguida lo
 * que se acaba de cambiar, y enseñaría lo de antes.
 */
function useAccion<P, R>(
  accion: (repositorio: RepositorioSeguimiento, parametros: P) => Promise<R>,
) {
  const repositorio = useRepositorioSeguimiento();
  const { usuarioId } = useSincronizacion();
  const cliente = useQueryClient();

  return useMutation({
    mutationFn: (parametros: P) => accion(repositorio, parametros),
    onSuccess: () =>
      cliente.invalidateQueries({ queryKey: clavesConsulta.inscripciones(usuarioId) }),
  });
}

/** Empieza uno de los que se ofrecen, con el aviso y los días que se elijan. */
export function useEmpezarPlan() {
  const idioma = useTranslation().i18n.language;
  return useAccion(
    (
      repositorio,
      plan: { readonly planId: string; readonly hoy: string; readonly ajustes?: AjustesDePlan },
    ): Promise<Inscripcion> => empezarPlan(repositorio, { ...plan, idioma }),
  );
}

/** Empieza un plan a medida: el de `planEnProyecto`, o el de un grupo. Da la inscripción. */
export const useCrearPlan = () =>
  useAccion((repositorio, plan: PlanPropio): Promise<Inscripcion> => repositorio.crearPropio(plan));

/** El nombre, los días y el aviso. En los del catálogo, los días y el aviso. */
export const useAjustarPlan = () =>
  useAccion((repositorio, cambios: CambiosDePlan) => repositorio.ajustar(cambios));

/** Vuelve a repartir lo que queda. Las lecturas son las de `reajustar`. */
export const useCambiarRitmo = () =>
  useAccion(
    (
      repositorio,
      {
        inscripcionId,
        lecturas,
      }: { readonly inscripcionId: string; readonly lecturas: readonly string[] },
    ) => repositorio.cambiarLecturas(inscripcionId, lecturas),
  );

/** «Seguir desde aquí». Lo que se salta queda sin leer, y se puede volver. */
export const useSaltarALectura = () =>
  useAccion(
    (
      repositorio,
      { inscripcionId, numero }: { readonly inscripcionId: string; readonly numero: number },
    ) => repositorio.saltarA(inscripcionId, numero),
  );

/** Marca, o desmarca, un capítulo suelto de una lectura. No la acaba. */
export const useMarcarPasaje = () =>
  useAccion((repositorio, pasaje: PasajePorMarcar) => repositorio.marcarPasaje(pasaje));

/** Deshace «Marcar como leída». */
export const useDesmarcarDia = () =>
  useAccion(
    (
      repositorio,
      dia: { readonly inscripcionId: string; readonly numero: number; readonly totalDias: number },
    ) => repositorio.desmarcarDia(dia),
  );

/** El ánimo que acompaña a una lectura ya marcada, en las de un grupo. */
export const usePonerAnimo = () =>
  useAccion(
    (
      repositorio,
      dia: {
        readonly inscripcionId: string;
        readonly numero: number;
        readonly animo: string | null;
      },
    ) => repositorio.ponerAnimo(dia),
  );

/** Qué pasó con la acción de un día. Se puede decir antes de darlo por leído, y otro día. */
export const usePonerPractica = () =>
  useAccion(
    (
      repositorio,
      dia: {
        readonly inscripcionId: string;
        readonly numero: number;
        readonly practica: Practica | null;
      },
    ) => repositorio.ponerPractica(dia),
  );

/** Pone al día lo que se sabe del grupo. Con `null`, el plan sigue como personal. */
export const useCambiarGrupoDelPlan = () =>
  useAccion(
    (
      repositorio,
      { inscripcionId, grupo }: { readonly inscripcionId: string; readonly grupo: DelGrupo | null },
    ) => repositorio.cambiarGrupo(inscripcionId, grupo),
  );

/** En qué recuerdo del Memorial se ha guardado haberlo terminado. */
export const useAnotarRecuerdoDelPlan = () =>
  useAccion(
    (
      repositorio,
      { inscripcionId, recuerdo }: { readonly inscripcionId: string; readonly recuerdo: string },
    ) => repositorio.anotarRecuerdo(inscripcionId, recuerdo),
  );

/** A la papelera, con lo que se escribió en él. */
export const useBorrarPlan = () =>
  useAccion((repositorio, inscripcionId: string) => repositorio.retirar(inscripcionId));

export function useRepetirPlan() {
  const repositorio = useRepositorioSeguimiento();
  const { usuarioId } = useSincronizacion();
  const cliente = useQueryClient();

  return useMutation({
    mutationFn: (inscripcionId: string) => repositorio.repetir(inscripcionId),
    // Se espera a que la lista la tenga: la pantalla abre enseguida su primer día.
    onSuccess: () =>
      cliente.invalidateQueries({ queryKey: clavesConsulta.inscripciones(usuarioId) }),
  });
}

export function useCompletarDia() {
  const repositorio = useRepositorioSeguimiento();
  const { usuarioId } = useSincronizacion();
  const cliente = useQueryClient();

  return useMutation({
    mutationFn: (parametros: DesdeFormulario<DiaPorCompletar>) =>
      repositorio.completarDia(parametros),
    // Se invalida la rama entera de lo propio, no el catálogo: marcar un día no cambia lo que
    // QFaith publica. Y se espera: lo que se abre después dice cuál es la siguiente.
    onSuccess: () => cliente.invalidateQueries({ queryKey: ['planes', 'mios', usuarioId] }),
  });
}

/** Seguir, o terminar, cuando el día por el que se iba ya no está en el plan. */
export function useDejarAtras() {
  const repositorio = useRepositorioSeguimiento();
  const { usuarioId } = useSincronizacion();
  const cliente = useQueryClient();

  return useMutation({
    mutationFn: (parametros: {
      readonly inscripcionId: string;
      readonly siguiente: number | null;
    }) => repositorio.dejarAtras(parametros),
    // Se espera: la pantalla pasa enseguida al día que toca, o a la lista.
    onSuccess: () =>
      cliente.invalidateQueries({ queryKey: clavesConsulta.inscripciones(usuarioId) }),
  });
}

/** Corrige lo escrito en un día ya leído. No mueve el plan ni cambia la fecha. */
export const useReescribirReflexion = () =>
  useAccion((repositorio, parametros: DesdeFormulario<ReflexionReescrita>) =>
    repositorio.reescribirReflexion(parametros),
  );

export function useCambiarEstadoPlan() {
  const repositorio = useRepositorioSeguimiento();
  const { usuarioId } = useSincronizacion();
  const cliente = useQueryClient();

  return useMutation({
    mutationFn: async (parametros: {
      readonly inscripcionId: string;
      readonly accion: 'pausar' | 'retomar' | 'abandonar';
    }) => {
      const { inscripcionId, accion } = parametros;
      if (accion === 'pausar') return repositorio.pausar(inscripcionId);
      if (accion === 'retomar') return repositorio.retomar(inscripcionId);
      return repositorio.abandonar(inscripcionId);
    },
    onSuccess: () => {
      void cliente.invalidateQueries({ queryKey: ['planes', 'mios', usuarioId] });
    },
  });
}
