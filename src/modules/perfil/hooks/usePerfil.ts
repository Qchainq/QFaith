// Puente entre las pantallas de Perfil y los casos de uso.
//
// El perfil y los ajustes se leen y se cambian en la copia del teléfono, y una
// sola consulta de fondo los pone al día con el servidor. Los dispositivos y
// la eliminación de la cuenta solo existen allí: sin red no hay nada que
// enseñar ni que cambiar, y las pantallas lo dicen.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo } from 'react';

import { configuracion } from '@shared/constants/configuracion';
import type { Copia } from '@shared/database/copiaDeCuenta';
import { tokenAcceso } from '@shared/services/auth/servicioAutenticacion';
import { crearClienteRest } from '@shared/services/supabase/rest';
import {
  crearRepositorioPerfil,
  type RepositorioPerfil,
} from '@shared/services/supabase/repositorioPerfil';
import { useEstadoSesion } from '@shared/state/estadoSesion';

import { conCambios, dudas, porEnviar, type Duda } from '../models/cambiosSinEnviar';
import type { BorradorPerfil, Perfil } from '../models/perfil';
import { crearRepositorioCuenta } from '../repositories/repositorioCuenta';
import {
  aAjustes,
  aPerfil,
  cancelarEliminacion,
  eliminacionPendiente,
  guardarAjustes,
  guardarPerfil,
  listarDispositivos,
  revocarDispositivo,
  solicitarEliminacion,
  type CambioAjustes,
} from '../use-cases/gestionPerfil';
import { aplicarPreferencias, olvidarPreferencias } from '../use-cases/aplicarPreferencias';

type Parte = 'perfil' | 'ajustes';

export const clavesConsulta = {
  /** Lo que hay en el teléfono, de las dos partes. */
  copias: (usuarioId: string) => ['perfil', usuarioId, 'copia'] as const,
  copia: (usuarioId: string, parte: Parte) => ['perfil', usuarioId, 'copia', parte] as const,
  alDia: (usuarioId: string) => ['perfil', usuarioId, 'al-dia'] as const,
  dispositivos: (usuarioId: string) => ['perfil', usuarioId, 'dispositivos'] as const,
  eliminacion: (usuarioId: string) => ['perfil', usuarioId, 'eliminacion'] as const,
};

export function useRepositorioPerfil(repositorio?: RepositorioPerfil): RepositorioPerfil {
  // Puede no haber nadie: las preferencias se piden también antes de entrar.
  const usuarioId = useEstadoSesion((estado) => estado.usuario?.id);
  return useMemo(
    () =>
      repositorio ??
      crearRepositorioPerfil(
        crearClienteRest({
          proveerToken: async () => (usuarioId === undefined ? null : tokenAcceso(usuarioId)),
        }),
      ),
    [repositorio, usuarioId],
  );
}

/**
 * Identidad de la sesión.
 *
 * Falla si no hay usuario: una pantalla de perfil sin saber de quién es no
 * puede leer ni escribir nada, y devolver una cadena vacía llevaría a
 * consultas contra un identificador que no existe.
 */
function useIdentidad(): { readonly usuarioId: string; readonly dispositivoId: string | null } {
  const usuario = useEstadoSesion((estado) => estado.usuario);
  const dispositivoId = useEstadoSesion((estado) => estado.dispositivoId);
  if (usuario === null) throw new Error('usePerfil sin sesión abierta');
  return { usuarioId: usuario.id, dispositivoId };
}

function useRepositorioCuenta(repositorio?: RepositorioPerfil) {
  const remoto = useRepositorioPerfil(repositorio);
  return useMemo(() => crearRepositorioCuenta(remoto), [remoto]);
}

/**
 * Trae lo del servidor y envía lo que se cambió sin red.
 *
 * Lleva las dos partes aunque quien la pida solo use una: los ajustes se miran
 * siempre que la aplicación está abierta, y el perfil solo en su pantalla. Un
 * nombre cambiado en el avión no puede esperar a que se vuelva a entrar ahí.
 */
function usePuestaAlDia(repositorio?: RepositorioPerfil) {
  const cuenta = useRepositorioCuenta(repositorio);
  const cliente = useQueryClient();
  const { usuarioId } = useIdentidad();

  return useQuery({
    queryKey: clavesConsulta.alDia(usuarioId),
    queryFn: async () => {
      try {
        await cuenta.ponerAlDia(usuarioId);
        return true;
      } finally {
        // También si falló: una de las dos partes pudo llegar.
        await cliente.invalidateQueries({ queryKey: clavesConsulta.copias(usuarioId) });
      }
    },
    refetchInterval: configuracion.sincronizacion.intervaloMs,
  });
}

/** Lo que las dos partes tienen en común. */
function useCopia<Fila extends object, Modelo>(
  parte: Parte,
  leer: (usuarioId: string) => Promise<Copia<Fila> | null>,
  aModelo: (fila: Fila) => Modelo,
  repositorio?: RepositorioPerfil,
) {
  const { usuarioId } = useIdentidad();
  const alDia = usePuestaAlDia(repositorio);
  const local = useQuery({
    queryKey: clavesConsulta.copia(usuarioId, parte),
    queryFn: () => leer(usuarioId),
  });
  const copia = local.data;

  return {
    /** `undefined` mientras no se sepa, que no es lo mismo que «sin elegir». */
    data: useMemo(
      () => (copia === undefined || copia === null ? undefined : aModelo(conCambios(copia))),
      [copia, aModelo],
    ),
    isPending: local.isPending || (copia === null && alDia.isPending),
    /** Si el servidor ha contestado desde que se abrió la aplicación. */
    confirmado: alDia.data === true,
    /** Hay cambios guardados solo aquí porque no se han podido enviar. */
    sinEnviar:
      alDia.failureCount > 0 &&
      copia !== undefined &&
      copia !== null &&
      Object.keys(porEnviar(copia)).length > 0,
    dudas: useMemo(() => (copia === undefined || copia === null ? [] : dudas(copia)), [copia]),
  };
}

export function usePerfil(repositorio?: RepositorioPerfil) {
  const cuenta = useRepositorioCuenta(repositorio);
  return useCopia('perfil', cuenta.perfil.leer, aPerfil, repositorio);
}

export function useAjustes(repositorio?: RepositorioPerfil) {
  const cuenta = useRepositorioCuenta(repositorio);
  return useCopia('ajustes', cuenta.ajustes.leer, aAjustes, repositorio);
}

/**
 * Mantiene puestos el tema y el idioma de quien esté dentro.
 *
 * Solo mira la copia del teléfono: la que cambia al elegir otro aquí, y también
 * cuando llega uno elegido en otro dispositivo. No pregunta al servidor, porque
 * se usa además con la aplicación bloqueada y sin nadie dentro.
 */
export function usePreferenciasPuestas(usuarioId: string | null): void {
  const { ajustes, perfil } = useCopiasLocales(usuarioId);
  const tema = ajustes === undefined ? undefined : aAjustes(ajustes).tema;
  const idioma = perfil === undefined ? undefined : aPerfil(perfil).idioma;

  useEffect(() => {
    if (usuarioId === null) void olvidarPreferencias();
  }, [usuarioId]);
  useEffect(() => {
    void aplicarPreferencias({
      ...(tema === undefined ? {} : { tema }),
      ...(idioma === undefined ? {} : { idioma }),
    });
  }, [tema, idioma]);
}

/**
 * Si la persona quiere su contenido en la nube, y con qué red.
 *
 * Mientras no se sepa es que no: en un teléfono recién estrenado hay que
 * esperar a que lleguen sus ajustes antes de subir nada.
 */
export function useCopiaEnLaNube(usuarioId: string): {
  readonly seSabe: boolean;
  readonly encendida: boolean;
  readonly soloConWifi: boolean;
} {
  const { ajustes } = useCopiasLocales(usuarioId);
  return {
    seSabe: ajustes !== null && ajustes !== undefined,
    encendida: ajustes?.cloud_backup_enabled ?? false,
    soloConWifi: ajustes?.wifi_only_downloads ?? false,
  };
}

/**
 * Si se pidió no gastar datos móviles. `null` mientras no se sepa: quien lo use decide
 * qué hacer entonces.
 */
export function useSoloConWifi(usuarioId: string): boolean | null {
  return useCopiasLocales(usuarioId).ajustes?.wifi_only_downloads ?? null;
}

/** Lo que dice la copia del teléfono, sin pedirle nada al servidor. */
function useCopiasLocales(usuarioId: string | null) {
  const cuenta = useRepositorioCuenta();
  const quien = usuarioId ?? '';
  const ajustes = useQuery({
    queryKey: clavesConsulta.copia(quien, 'ajustes'),
    queryFn: () => cuenta.ajustes.leer(quien),
    enabled: usuarioId !== null,
  }).data;
  const perfil = useQuery({
    queryKey: clavesConsulta.copia(quien, 'perfil'),
    queryFn: () => cuenta.perfil.leer(quien),
    enabled: usuarioId !== null,
  }).data;
  return {
    ajustes: ajustes === undefined || ajustes === null ? undefined : conCambios(ajustes),
    perfil: perfil === undefined || perfil === null ? undefined : conCambios(perfil),
  };
}

/** Una duda y de qué parte es: las columnas de las dos no se mezclan. */
export interface DudaDeCuenta extends Duda {
  readonly parte: Parte;
}

/** Lo que se cambió a la vez aquí y en otro dispositivo. */
export function useDudasDeCuenta(repositorio?: RepositorioPerfil): readonly DudaDeCuenta[] {
  const perfil = usePerfil(repositorio).dudas;
  const ajustes = useAjustes(repositorio).dudas;
  return useMemo(
    () => [
      ...perfil.map((duda) => ({ ...duda, parte: 'perfil' as const })),
      ...ajustes.map((duda) => ({ ...duda, parte: 'ajustes' as const })),
    ],
    [perfil, ajustes],
  );
}

/**
 * Lo que toca tras cambiar algo en el teléfono: enseñarlo y, sin que nadie
 * espere por ello, enviarlo.
 */
function useTrasCambiarLaCopia() {
  const { usuarioId } = useIdentidad();
  const cliente = useQueryClient();
  return async () => {
    await cliente.invalidateQueries({ queryKey: clavesConsulta.copias(usuarioId) });
    void cliente.invalidateQueries({ queryKey: clavesConsulta.alDia(usuarioId) });
  };
}

export function useResolverDuda(repositorio?: RepositorioPerfil) {
  const cuenta = useRepositorioCuenta(repositorio);
  const { usuarioId } = useIdentidad();
  const trasCambiar = useTrasCambiarLaCopia();

  return useMutation({
    mutationFn: ({
      duda: { parte, ...duda },
      eleccion,
    }: {
      readonly duda: DudaDeCuenta;
      readonly eleccion: 'aqui' | 'alli';
    }) => cuenta[parte].resolver(usuarioId, duda, eleccion),
    onSuccess: trasCambiar,
  });
}

export function useDispositivos(repositorio?: RepositorioPerfil) {
  const repo = useRepositorioPerfil(repositorio);
  const { usuarioId, dispositivoId } = useIdentidad();

  return useQuery({
    queryKey: clavesConsulta.dispositivos(usuarioId),
    queryFn: () => listarDispositivos(repo, usuarioId, dispositivoId),
  });
}

export function useEliminacionPendiente(repositorio?: RepositorioPerfil) {
  const repo = useRepositorioPerfil(repositorio);
  const { usuarioId } = useIdentidad();

  return useQuery({
    queryKey: clavesConsulta.eliminacion(usuarioId),
    queryFn: () => eliminacionPendiente(repo, usuarioId),
  });
}

function useRefrescoDePerfil() {
  const { usuarioId } = useIdentidad();
  const cliente = useQueryClient();
  return () => {
    void cliente.invalidateQueries({ queryKey: ['perfil', usuarioId] });
  };
}

export function useGuardarPerfil(repositorio?: RepositorioPerfil) {
  const cuenta = useRepositorioCuenta(repositorio);
  const { usuarioId } = useIdentidad();
  const trasCambiar = useTrasCambiarLaCopia();

  return useMutation({
    mutationFn: ({
      borrador,
      visto,
    }: {
      readonly borrador: BorradorPerfil;
      readonly visto: Perfil;
    }) => guardarPerfil(cuenta, usuarioId, borrador, visto),
    onSuccess: trasCambiar,
  });
}

export function useGuardarAjustes(repositorio?: RepositorioPerfil) {
  const cuenta = useRepositorioCuenta(repositorio);
  const { usuarioId } = useIdentidad();
  const trasCambiar = useTrasCambiarLaCopia();

  return useMutation({
    mutationFn: (cambio: CambioAjustes) => guardarAjustes(cuenta, usuarioId, cambio),
    onSuccess: trasCambiar,
  });
}

export function useRevocarDispositivo(repositorio?: RepositorioPerfil) {
  const repo = useRepositorioPerfil(repositorio);
  const { usuarioId, dispositivoId } = useIdentidad();
  const refrescar = useRefrescoDePerfil();

  return useMutation({
    mutationFn: (id: string) =>
      revocarDispositivo(repo, {
        usuarioId,
        dispositivoId: id,
        dispositivoActualId: dispositivoId,
      }),
    onSuccess: refrescar,
  });
}

export function useSolicitarEliminacion(repositorio?: RepositorioPerfil) {
  const repo = useRepositorioPerfil(repositorio);
  const { usuarioId } = useIdentidad();
  const refrescar = useRefrescoDePerfil();

  return useMutation({
    mutationFn: () => solicitarEliminacion(repo, usuarioId),
    // También si falla: puede ser que ya la hubiera pedido o cancelado desde
    // otro dispositivo, y entonces hay que enseñar lo que hay.
    onSettled: refrescar,
  });
}

export function useCancelarEliminacion(repositorio?: RepositorioPerfil) {
  const repo = useRepositorioPerfil(repositorio);
  const { usuarioId } = useIdentidad();
  const refrescar = useRefrescoDePerfil();

  return useMutation({
    mutationFn: (solicitudId: string) => cancelarEliminacion(repo, { usuarioId, solicitudId }),
    onSettled: refrescar,
  });
}
