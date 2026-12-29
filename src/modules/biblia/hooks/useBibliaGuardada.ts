// Tener una traducción en el teléfono: pedirla, traerla, saber cómo va y quitarla.
//
// Pedirla solo lo anota. Traerla es una consulta que se enciende mientras falte algo
// y se pueda, y por eso sobrevive a cambiar de pantalla, a un corte y a cerrar la
// aplicación: al volver sigue por donde iba.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { usePuedeDescargar } from '@modules/sincronizacion/hooks/usePuedeDescargar';
import { useSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import { configuracion } from '@shared/constants/configuracion';
import { esErrorApp } from '@shared/errores/erroresApp';
import { falloDeLoUltimo, mensajeDeFallo } from '@shared/errores/fallos';
import { useEstadoSesion } from '@shared/state/estadoSesion';

import type { Traduccion } from '../models/biblia';
import {
  situacionDeDescarga,
  type BibliaGuardada,
  type MarchaDescarga,
  type SituacionDescarga,
} from '../models/bibliaGuardada';
import { pedirBiblia, traerBiblias } from '../use-cases/descargarBiblia';
import {
  clavesConsulta,
  useRepositorioBiblia,
  useRepositorioGuardada,
  useTraerLibros,
} from './useBiblia';

const NINGUNA: readonly BibliaGuardada[] = [];

/**
 * Vale la pena insistir sola: un corte, o el servidor ocupado. No un teléfono lleno, que
 * volvería a bajar lo mismo para nada. La sesión también se arregla sola: abierta sin
 * conexión todavía no la hay, y llega con ella.
 */
const seArreglaSolo = (causa: unknown): boolean =>
  esErrorApp(causa) && (causa.puedeReintentarse || causa.categoria === 'autenticacion');

export function useGuardadas() {
  const guardada = useRepositorioGuardada();
  const { usuarioId } = useSincronizacion();
  return useQuery({
    queryKey: clavesConsulta.guardadas(usuarioId),
    queryFn: () => guardada.listar(),
  });
}

/**
 * Trae lo que se ha pedido. Lo usan a la vez `BibliaAlDia`, que lo mantiene en marcha
 * en cualquier pantalla, y la Biblia, que enseña cómo va: es la misma consulta.
 */
export function useTraerBiblias() {
  const repositorio = useRepositorioBiblia();
  const guardada = useRepositorioGuardada();
  const { usuarioId } = useSincronizacion();
  const cliente = useQueryClient();
  const guardadas = useGuardadas().data ?? NINGUNA;
  const permiso = usePuedeDescargar(usuarioId);
  // Bloqueada no hay claves con las que guardar nada.
  const abierta = useEstadoSesion((estado) => estado.fase === 'lista');

  const ids = guardadas
    .filter(({ retirada }) => !retirada)
    .map(({ traduccion }) => traduccion.id)
    .sort();
  const encendida = abierta && permiso === 'si' && ids.length > 0;

  // Apagar una consulta no para lo que ya está haciendo.
  useEffect(() => {
    if (!encendida) void cliente.cancelQueries({ queryKey: clavesConsulta.traer(usuarioId) });
  }, [encendida, cliente, usuarioId]);

  const consulta = useQuery({
    queryKey: clavesConsulta.traer(usuarioId, ids),
    queryFn: async ({ signal }) => {
      await traerBiblias({
        repositorio,
        guardada,
        cancelada: () => signal.aborted,
        alAvanzar: (biblia) => {
          cliente.setQueryData<readonly BibliaGuardada[]>(
            clavesConsulta.guardadas(usuarioId),
            (antes) =>
              antes?.map((una) => (una.traduccion.id === biblia.traduccion.id ? biblia : una)),
          );
        },
      });
      return true;
    },
    enabled: encendida,
    retry: (veces, causa) => veces < 2 && seArreglaSolo(causa),
    retryDelay: (veces) => configuracion.descargas.esperaMs * 2 ** veces,
    // Nadie avisa de que ha vuelto la conexión. Y con todo aquí, una vez al día se
    // pregunta si se puede seguir teniendo.
    refetchInterval: ({ state }) => {
      if (state.status !== 'error') return configuracion.descargas.vigenciaMs;
      return seArreglaSolo(state.error) ? configuracion.descargas.insistirMs : false;
    },
  });

  const parada = consulta.isError && !consulta.isFetching;
  const marcha: MarchaDescarga =
    permiso === 'esperaWifi'
      ? 'esperaWifi'
      : !parada
        ? 'enMarcha'
        : seArreglaSolo(consulta.error)
          ? 'enPausa'
          : 'fallida';

  return { guardadas, marcha, consulta };
}

export interface BibliasEnElTelefono {
  readonly guardadas: readonly BibliaGuardada[];
  readonly situacionDe: (traduccion: Traduccion) => SituacionDescarga | null;
  /** Por qué se ha parado, si no va a seguir sola. Clave de i18n. */
  readonly motivo: string | null;
  /** Lo último que se ha pulsado y no ha salido. Clave de i18n. */
  readonly fallo: string | null;
  readonly olvidarFallo: () => void;
  readonly pedir: (traduccion: Traduccion) => void;
  /** La que se acaba de pedir, mientras se mira qué trae. */
  readonly pidiendo: string | null;
  readonly quitar: (traduccionId: string) => void;
  readonly seguir: () => void;
}

export function useBibliasEnElTelefono(): BibliasEnElTelefono {
  const guardada = useRepositorioGuardada();
  const { usuarioId } = useSincronizacion();
  const cliente = useQueryClient();
  const { guardadas, marcha, consulta } = useTraerBiblias();
  const traerLibros = useTraerLibros();

  const ponerAlDia = async (): Promise<void> => {
    await cliente.invalidateQueries({ queryKey: clavesConsulta.guardadas(usuarioId) });
    // Quitar una y volver a pedirla da la misma consulta de antes, que daría lo suyo por
    // hecho. La que ya esté en marcha no se empieza de nuevo.
    await cliente.invalidateQueries(
      { queryKey: clavesConsulta.traer(usuarioId) },
      { cancelRefetch: false },
    );
  };

  const pedir = useMutation({
    mutationFn: async (traduccion: Traduccion) =>
      pedirBiblia(guardada, { traduccion, libros: await traerLibros(traduccion.id) }),
    onSettled: () => void ponerAlDia(),
  });
  const quitar = useMutation({
    mutationFn: async (traduccionId: string) => {
      // Primero parar: si no, lo que estuviera llegando se guardaría después.
      await cliente.cancelQueries({ queryKey: clavesConsulta.traer(usuarioId) });
      await guardada.quitar(traduccionId);
    },
    onSettled: () => void ponerAlDia(),
  });

  return {
    guardadas,
    situacionDe: (traduccion) =>
      situacionDeDescarga(
        traduccion,
        guardadas.find((una) => una.traduccion.id === traduccion.id),
        marcha,
      ),
    motivo:
      marcha === 'fallida' ? mensajeDeFallo(consulta.error, 'biblia.descarga.sinSitio') : null,
    fallo: falloDeLoUltimo([pedir, 'errores.cambio'], [quitar, 'errores.cambio']),
    olvidarFallo: () => {
      pedir.reset();
      quitar.reset();
    },
    pedir: (traduccion) => pedir.mutate(traduccion),
    pidiendo: pedir.isPending ? pedir.variables.id : null,
    quitar: (traduccionId) => quitar.mutate(traduccionId),
    seguir: () => void consulta.refetch(),
  };
}
