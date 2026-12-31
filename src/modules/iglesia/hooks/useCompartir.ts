// Puente entre las pantallas y lo que se comparte.
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';

import { useCopiaEnLaNube } from '@modules/perfil/hooks/usePerfil';
import { useSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import { sincronizarConEstado } from '@modules/sincronizacion/use-cases/sincronizarConEstado';
import { configuracion } from '@shared/constants/configuracion';
import { tokenAcceso } from '@shared/services/auth/servicioAutenticacion';
import { olvidarLoDeOtrasPersonas } from '@shared/services/contenido/loDeOtrasPersonas';
import { limpiar } from '@shared/services/crypto/codificacion';
import { parDeCompartir } from '@shared/services/keys/servicioClaves';
import {
  crearRepositorioComparticion,
  type Camino,
  type RepositorioComparticion,
} from '@shared/services/supabase/repositorioComparticion';
import type { RepositorioIglesia } from '@shared/services/supabase/repositorioIglesia';
import { crearClienteRest } from '@shared/services/supabase/rest';

import {
  claveDeCamino,
  type AccionSobreLoRecibido,
  type Alcance,
  type ContenidoCompartido,
} from '../models/compartir';
import {
  alcanceDe,
  compartirPeticion,
  destinosPosibles,
  dondeEstaCompartida,
  hacerConLoRecibido,
  recibidasDe,
  retirarComparticion,
  sinRecibirDe,
} from '../use-cases/compartirPeticion';
import { clavesConsulta, useRepositorioIglesia, useUsuarioId } from './useIglesia';

const claves = {
  destinos: (usuarioId: string) => [...clavesConsulta.todo(usuarioId), 'destinos'] as const,
  alcance: (usuarioId: string, camino: string) =>
    [...clavesConsulta.todo(usuarioId), 'alcance', camino] as const,
  donde: (usuarioId: string, peticionId: string) =>
    [...clavesConsulta.todo(usuarioId), 'donde', peticionId] as const,
  recibidas: (usuarioId: string) => [...clavesConsulta.todo(usuarioId), 'recibidas'] as const,
  sinRecibir: (usuarioId: string) => [...clavesConsulta.todo(usuarioId), 'sin-recibir'] as const,
  /** Aparte: que cambie algo de la iglesia no es motivo para publicarla otra vez. */
  clave: (usuarioId: string) => ['clave-de-compartir', usuarioId] as const,
};

/**
 * Trae otra vez lo que haya cambiado.
 *
 * Si ha salido bien se espera: decir que está hecho con lo de antes todavía delante
 * no se creería. Si ha fallado no: sin red, traerlo tarda varios segundos en
 * rendirse, y mientras tanto no se diría que algo ha ido mal.
 */
const alTerminar =
  (cliente: QueryClient, queryKey: readonly unknown[]) =>
  (_: unknown, causa: unknown): Promise<void> | undefined => {
    const trayendo = cliente.invalidateQueries({ queryKey });
    return causa === null ? trayendo : undefined;
  };

function useRepositorioComparticion(
  repositorio?: RepositorioComparticion,
): RepositorioComparticion {
  const usuarioId = useUsuarioId();
  return useMemo(
    () =>
      repositorio ??
      crearRepositorioComparticion(
        crearClienteRest({ proveerToken: async () => tokenAcceso(usuarioId) }),
      ),
    [repositorio, usuarioId],
  );
}

/**
 * Publica la clave con la que las demás personas le sellan algo a esta.
 *
 * Una vez por sesión. Sin red se vuelve a probar sola: hasta que llegue, nadie le
 * puede compartir nada.
 */
export function usePublicarClave(repositorio?: RepositorioComparticion): void {
  const repo = useRepositorioComparticion(repositorio);
  const usuarioId = useUsuarioId();

  useQuery({
    queryKey: claves.clave(usuarioId),
    queryFn: async () => {
      const { privada, publicaBase64 } = parDeCompartir();
      limpiar(privada);
      await repo.publicarClave({ usuarioId, publicaBase64 });
      return true;
    },
    enabled: (consulta) => consulta.state.data !== true,
    refetchInterval: configuracion.sincronizacion.intervaloMs,
  });
}

/** Por dónde se puede compartir. */
export function useDestinos(repositorio?: RepositorioIglesia) {
  const repo = useRepositorioIglesia(repositorio);
  const usuarioId = useUsuarioId();
  return useQuery({
    queryKey: claves.destinos(usuarioId),
    queryFn: () => destinosPosibles(repo, usuarioId),
  });
}

/** A cuántas personas llegaría. Se mira siempre de nuevo: se va a enviar a esas. */
export function useAlcance(camino: Camino | null, repositorio?: RepositorioComparticion) {
  const repo = useRepositorioComparticion(repositorio);
  const usuarioId = useUsuarioId();
  return useQuery({
    queryKey: claves.alcance(usuarioId, camino === null ? '' : claveDeCamino(camino)),
    queryFn: () =>
      camino === null ? { personas: [], sinClave: 0, demasiadas: false } : alcanceDe(repo, camino),
    enabled: camino !== null,
    gcTime: 0,
  });
}

export function useDondeEsta(peticionId: string, repositorio?: RepositorioComparticion) {
  const repo = useRepositorioComparticion(repositorio);
  const usuarioId = useUsuarioId();
  return useQuery({
    queryKey: claves.donde(usuarioId, peticionId),
    queryFn: () => dondeEstaCompartida(repo, { peticionId, usuarioId }),
  });
}

export interface Envio {
  readonly contenido: ContenidoCompartido;
  readonly camino: Camino;
  readonly personas: Alcance['personas'];
  readonly caducaEn: string | null;
  /** Ya se le ha avisado de que ese texto puede herir, y lo envía igual. */
  readonly aSabiendas: boolean;
}

export function useCompartir(peticionId: string, repositorio?: RepositorioComparticion) {
  const repo = useRepositorioComparticion(repositorio);
  const usuarioId = useUsuarioId();
  const cliente = useQueryClient();
  const { motor } = useSincronizacion();
  const { encendida } = useCopiaEnLaNube(usuarioId);

  return useMutation({
    mutationFn: (envio: Envio) =>
      compartirPeticion(repo, {
        ...envio,
        usuarioId,
        peticionId,
        // Con la copia en la nube apagada no se sube nada, ni siquiera por esto. Lo
        // que se diga después explica qué hace falta.
        subir: async () => (encendida ? sincronizarConEstado(motor) : undefined),
      }),
    // También si falla: puede que haya cambiado a quién le llegaría.
    onSettled: alTerminar(cliente, clavesConsulta.todo(usuarioId)),
  });
}

export function useRetirar(peticionId: string, repositorio?: RepositorioComparticion) {
  const repo = useRepositorioComparticion(repositorio);
  const usuarioId = useUsuarioId();
  const cliente = useQueryClient();

  return useMutation({
    mutationFn: (camino: Camino) => retirarComparticion(repo, { peticionId, usuarioId, camino }),
    onSettled: alTerminar(cliente, claves.donde(usuarioId, peticionId)),
  });
}

interface Repositorios {
  readonly comparticion?: RepositorioComparticion | undefined;
  readonly iglesia?: RepositorioIglesia | undefined;
}

/** Lo que otras personas han compartido. Vive en la memoria y en ningún otro sitio. */
export function useRecibidas(repositorios: Repositorios = {}, activo = true) {
  const comparticion = useRepositorioComparticion(repositorios.comparticion);
  const iglesia = useRepositorioIglesia(repositorios.iglesia);
  const usuarioId = useUsuarioId();
  return useQuery({
    queryKey: claves.recibidas(usuarioId),
    queryFn: () => recibidasDe({ comparticion, iglesia }, usuarioId, parDeCompartir),
    enabled: activo,
  });
}

/** De quién se ha dejado de recibir. */
export function useSinRecibir(repositorios: Repositorios = {}) {
  const comparticion = useRepositorioComparticion(repositorios.comparticion);
  const iglesia = useRepositorioIglesia(repositorios.iglesia);
  const usuarioId = useUsuarioId();
  return useQuery({
    queryKey: claves.sinRecibir(usuarioId),
    queryFn: () => sinRecibirDe({ comparticion, iglesia }),
  });
}

export function useAccionSobreLoRecibido(repositorio?: RepositorioComparticion) {
  const repo = useRepositorioComparticion(repositorio);
  const { almacen } = useSincronizacion();
  const usuarioId = useUsuarioId();
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: async (accion: AccionSobreLoRecibido) => {
      await hacerConLoRecibido(repo, accion);
      // De quien no se quiere recibir tampoco se guarda aquí lo que escribió leyendo en grupo.
      if (
        accion.hacer === 'dejarDeRecibir' ||
        (accion.hacer === 'avisar' && accion.dejarDeRecibir)
      ) {
        await olvidarLoDeOtrasPersonas(almacen);
      }
    },
    // Todo: cambian también los acompañamientos y a quién se le puede compartir.
    onSettled: alTerminar(cliente, clavesConsulta.todo(usuarioId)),
  });
}
