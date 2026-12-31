// Puente entre las pantallas y lo que se enseñan las dos personas de un acompañamiento.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo } from 'react';

import { useRepositorioIglesia } from '@modules/iglesia/hooks/useIglesia';
import { useCopiaEnLaNube } from '@modules/perfil/hooks/usePerfil';
import {
  cambiarLoDelServidor,
  leerLoDelServidor,
  ponerLoDelServidor,
  siSePuede,
  useLoDelServidor,
  type LoDelServidor,
} from '@modules/sincronizacion/hooks/useLoDelServidor';
import { usePuedeSincronizar } from '@modules/sincronizacion/hooks/usePuedeSincronizar';
import { useSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import { configuracion } from '@shared/constants/configuracion';
import { diaDe } from '@shared/i18n/fechas';
import { tokenAcceso } from '@shared/services/auth/servicioAutenticacion';
import { esLoMismo } from '@shared/services/contenido/juntar';
import {
  claveDeDominio,
  clavesDerivadas,
  parDeCompartir,
} from '@shared/services/keys/servicioClaves';
import {
  crearRepositorioAcompanamiento,
  falloDeAcompanamiento,
} from '@shared/services/supabase/repositorioAcompanamiento';
import { crearClienteRest } from '@shared/services/supabase/rest';
import { useEstadoSincronizacion } from '@shared/state/estadoSincronizacion';

import type { Acompanamiento } from '../models/hojas';
import {
  crearRepositorioHojasVistas,
  type RepositorioHojasVistas,
} from '../repositories/repositorioHojasVistas';
import {
  hayEntreDos,
  ponerAlDiaEntreDos,
  verAcompanamientos,
  type AlDia,
  type FuentesEntreDos,
} from '../use-cases/entreDos';
import { traerLoUltimo } from '../use-cases/loUltimo';
import {
  clavesDeAcompanamiento,
  useDependencias,
  useRefrescarAcompanamientos,
  useRegistros,
  useRegistrosQuitados,
  useRepositorioRegistros,
} from './useRegistros';

export function useFuentesEntreDos(): FuentesEntreDos {
  const { usuarioId } = useSincronizacion();
  const dependencias = useDependencias();
  const { encendida } = useCopiaEnLaNube(usuarioId);
  const puede = usePuedeSincronizar(usuarioId);
  const registros = useRepositorioRegistros();
  const iglesia = useRepositorioIglesia();
  const vistas = useHojasVistas();
  const cliente = useQueryClient();
  return useMemo(
    () => ({
      registros,
      iglesia,
      servidor: crearRepositorioAcompanamiento(
        crearClienteRest({ proveerToken: async () => tokenAcceso(usuarioId) }),
      ),
      subir: async () => {
        // Con la copia apagada no hay otro teléfono que tenga que saberlo.
        if (!encendida) return;
        if (!puede) throw new Error('Ahora no se puede subir');
        await traerLoUltimo(dependencias);
      },
      olvidarLoVisto: async (acompanamientoId) => {
        const sinEl = (hay: readonly Acompanamiento[]) =>
          hay.filter(({ id }) => id !== acompanamientoId);
        cambiarLoDelServidor(cliente, clavesDeAcompanamiento.servidor(usuarioId), sinEl);
        cliente.removeQueries({ queryKey: clavesDeAcompanamiento.visto(usuarioId) });
        // Lo que ya se ha terminado no deja de estarlo porque esto no se pueda guardar.
        await siSePuede(vistas.quitar(acompanamientoId));
      },
    }),
    [registros, iglesia, vistas, cliente, usuarioId, dependencias, encendida, puede],
  );
}

function useHojasVistas(): RepositorioHojasVistas {
  const { almacen, usuarioId } = useSincronizacion();
  return useMemo(
    () =>
      crearRepositorioHojasVistas({
        almacen,
        usuarioId,
        clave: () => claveDeDominio('agenda'),
        claveHash: () => clavesDerivadas().claveHash,
      }),
    [almacen, usuarioId],
  );
}

const noSabeDeEsto = (causa: unknown): boolean => falloDeAcompanamiento(causa) === 'noDisponible';

/** Los que están en marcha, por los dos lados, con lo que enseña la otra persona. */
export function useAcompanamientos(activo = true): LoDelServidor<readonly Acompanamiento[]> {
  const { usuarioId } = useSincronizacion();
  const fuentes = useFuentesEntreDos();
  const vistas = useHojasVistas();
  const cliente = useQueryClient();
  const clave = clavesDeAcompanamiento.servidor(usuarioId);
  return useLoDelServidor({
    clave,
    claveVista: clavesDeAcompanamiento.visto(usuarioId),
    traer: async () => {
      const deAntes = leerLoDelServidor<readonly Acompanamiento[]>(cliente, clave);
      const acompanamientos = await verAcompanamientos(fuentes, parDeCompartir);
      await siSePuede(vistas.guardar(acompanamientos));
      // Acaba de aceptar, o ha contestado: que lo suyo no espere a la próxima vuelta. La vuelta no
      // pasa por aquí, así que no se llaman la una a la otra.
      if (!esLoMismo(acompanamientos, deAntes)) {
        void cliente.invalidateQueries({ queryKey: clavesDeAcompanamiento.alDia(usuarioId) });
      }
      return acompanamientos;
    },
    vista: vistas.leer,
    noSabeDeEsto,
    activo,
  });
}

/**
 * Hace algo que necesita la red, o que la otra persona va a ver:
 * `await hacer((fuentes) => mirarCodigo(fuentes, codigo))`. Lanza si no ha podido.
 */
export function useHacerEntreDos() {
  const { usuarioId } = useSincronizacion();
  const fuentes = useFuentesEntreDos();
  const refrescar = useRefrescarAcompanamientos();
  const cliente = useQueryClient();
  const { mutateAsync, isPending } = useMutation({
    mutationFn: (tarea: (con: FuentesEntreDos) => Promise<unknown>) => tarea(fuentes),
    onSettled: async () => {
      // Sin esperarlo: sin red tardaría en rendirse, y lo de aquí ya está guardado.
      void cliente.invalidateQueries({ queryKey: clavesDeAcompanamiento.servidor(usuarioId) });
      await refrescar();
    },
    // Lo que se escribe para la otra persona no se queda en la caché de mutaciones.
    gcTime: 0,
  });
  const hacer = useCallback(
    <T>(tarea: (con: FuentesEntreDos) => Promise<T>): Promise<T> =>
      mutateAsync(tarea) as Promise<T>,
    [mutateAsync],
  );
  return { hacer, trabajando: isPending };
}

/**
 * Tiene al día lo que cada uno enseña al otro. No pinta nada.
 *
 * Se repite al cambiar algo aquí, al terminar de sincronizar y cada pocos minutos mientras la
 * aplicación está delante. Sin nadie con quien compartir no pregunta nada.
 */
export function useEntreDosAlDia({
  agendaDe,
  completa,
  version,
  activo,
}: Pick<AlDia, 'agendaDe'> & {
  /** Se ha podido abrir todo lo de la agenda. Sin ella se vería que ya no hay nada apuntado. */
  readonly completa: boolean;
  /** Cambia cuando cambia algo de la agenda que se pueda enseñar. */
  readonly version: string;
  readonly activo: boolean;
}): void {
  const { usuarioId } = useSincronizacion();
  const fuentes = useFuentesEntreDos();
  const dependencias = useDependencias();
  const vistas = useHojasVistas();
  const refrescar = useRefrescarAcompanamientos();
  const cliente = useQueryClient();
  const registros = useRegistros();
  const quitados = useRegistrosQuitados();
  const { encendida } = useCopiaEnLaNube(usuarioId);
  // Con cada ronda, y al dejar de tener algo por subir, se mira otra vez.
  const sincronizacion = useEstadoSincronizacion(
    ({ fase, ultimaCorrecta, porSubir, porTraer }) =>
      `${fase === 'error'} ${ultimaCorrecta} ${porSubir} ${porTraer}`,
  );
  const comparte = hayEntreDos(registros.data?.todos ?? [], quitados.data ?? []);
  useQuery({
    queryKey: [
      ...clavesDeAcompanamiento.alDia(usuarioId),
      registros.dataUpdatedAt,
      quitados.dataUpdatedAt,
      version,
      completa,
      encendida ? sincronizacion : 'sin copia',
    ],
    queryFn: async ({ signal }) => {
      try {
        const { acompanamientos, haCambiado, fallo } = await ponerAlDiaEntreDos(fuentes, {
          usuarioId,
          miPar: parDeCompartir,
          claveHash: () => clavesDerivadas().claveHash,
          agendaDe,
          hoy: diaDe(new Date().toISOString()),
          puedoPublicar: () => completa && !signal.aborted,
          traerLoUltimo: async () => {
            // Con la copia apagada no hay otro teléfono con el que ponerse de acuerdo.
            if (!encendida) return true;
            const { esLoLeido, seHaJuntado } = await traerLoUltimo(dependencias);
            // Lo que llega ya lo dice el motor. Esto lo ha hecho este teléfono.
            if (seHaJuntado) void refrescar();
            return esLoLeido;
          },
        });
        await siSePuede(vistas.guardar(acompanamientos));
        ponerLoDelServidor(cliente, clavesDeAcompanamiento.servidor(usuarioId), acompanamientos);
        if (haCambiado) await refrescar();
        if (fallo !== null) throw fallo;
      } catch (causa) {
        if (!noSabeDeEsto(causa)) throw causa;
      }
      return true;
    },
    enabled: activo && registros.isSuccess && comparte,
    staleTime: configuracion.sincronizacion.intervaloMs,
    refetchInterval: configuracion.sincronizacion.intervaloMs,
    // De cada vez no queda nada que guardar.
    gcTime: 0,
  });
}
