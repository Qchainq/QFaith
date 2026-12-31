// Puente entre la pantalla del acompañante y los casos de uso.
//
// Aquí se construye el servicio de IA con el proveedor real. Es el único
// punto del módulo donde aparece un proveedor, y ni siquiera es un SDK: es la
// función Edge, que es la que guarda la credencial.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { useSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import { tokenAcceso } from '@shared/services/auth/servicioAutenticacion';
import { PREPARATIVOS } from '@shared/services/ia/deteccionCrisis';
import { crearProveedorEdge } from '@shared/services/ia/proveedorEdge';
import { crearServicioIa, type ServicioIa } from '@shared/services/ia/servicioIa';
import type { ProveedorIa } from '@shared/services/ia/tipos';
import { claveDeDominio, clavesDerivadas } from '@shared/services/keys/servicioClaves';

import type { Mensaje } from '../models/conversacion';
import { crearRepositorioIa, type RepositorioIa } from '../repositories/repositorioIa';
import {
  borrarMemoria,
  contestarLoPendiente,
  enviarMensaje,
  listarConversaciones,
  listarMensajes,
  SIN_CONTESTAR,
  type ResultadoEnvio,
} from '../use-cases/conversar';

export const clavesConsulta = {
  conversaciones: (usuarioId: string) => ['ia', usuarioId, 'conversaciones'] as const,
  mensajes: (usuarioId: string, conversacionId: string) =>
    ['ia', usuarioId, 'mensajes', conversacionId] as const,
  /** Aparte de las demás: releerlas no puede olvidar que se está esperando. */
  esperando: (usuarioId: string) => ['iaEsperando', usuarioId] as const,
};

export function useRepositorioIa(): RepositorioIa {
  const { motor, almacen, usuarioId } = useSincronizacion();

  return useMemo(
    () =>
      crearRepositorioIa({
        motor,
        almacen,
        usuarioId,
        claveIa: () => claveDeDominio('ia'),
        claveHash: () => clavesDerivadas().claveHash,
      }),
    [motor, almacen, usuarioId],
  );
}

/**
 * Cómo construir el servicio de IA.
 *
 * `autorizadoEnviar` llega desde la pantalla, no de una configuración global:
 * el permiso es por conversación y por sesión, no una casilla que alguien
 * marcó una vez y olvidó.
 */
export function useServicioIa(
  proveedor: ProveedorIa | undefined,
): (autorizadoEnviar: boolean) => ServicioIa {
  const { t } = useTranslation();
  const { usuarioId } = useSincronizacion();

  return useCallback(
    (autorizadoEnviar) =>
      crearServicioIa({
        proveedor:
          proveedor ??
          crearProveedorEdge({
            proveerToken: async () => tokenAcceso(usuarioId),
            siNoQuiere: t('ia.respaldo'),
          }),
        textos: {
          crisis: t('ia.crisis'),
          respaldo: t('ia.respaldo'),
          sinConexion: t('ia.sinConexion'),
          sinServicio: t('ia.sinServicio'),
          topeDiario: t('ia.topeDiario'),
        },
        autorizadoEnviar,
      }),
    [proveedor, usuarioId, t],
  );
}

export function useConversaciones() {
  const repositorio = useRepositorioIa();
  const { usuarioId } = useSincronizacion();

  return useQuery({
    queryKey: clavesConsulta.conversaciones(usuarioId),
    queryFn: () => listarConversaciones(repositorio),
  });
}

export function useMensajes(conversacionId: string | null) {
  const repositorio = useRepositorioIa();
  const { usuarioId } = useSincronizacion();

  return useQuery({
    queryKey: clavesConsulta.mensajes(usuarioId, conversacionId ?? 'nueva'),
    queryFn: () => (conversacionId === null ? [] : listarMensajes(repositorio, conversacionId)),
  });
}

/**
 * ¿Se está esperando una respuesta en esta conversación?
 *
 * Quien se marcha mientras piensa y vuelve tiene que ver que sigue pensando. Antes parecía
 * sin contestar, y al pedirla otra vez llegaban dos.
 */
export function useSeEsperaRespuesta(conversacionId: string | null): boolean {
  const { usuarioId } = useSincronizacion();
  const cliente = useQueryClient();
  const clave = clavesConsulta.esperando(usuarioId);
  const { data } = useQuery({
    queryKey: clave,
    queryFn: () => cliente.getQueryData<readonly string[]>(clave) ?? [],
    staleTime: Infinity,
    gcTime: Infinity,
  });
  return conversacionId !== null && data?.includes(conversacionId) === true;
}

function useRefrescoDeIa() {
  const { usuarioId } = useSincronizacion();
  const cliente = useQueryClient();
  return () => {
    void cliente.invalidateQueries({ queryKey: ['ia', usuarioId] });
  };
}

export interface Envio {
  /** `null` para que se conteste a lo que se quedó sin respuesta. */
  readonly texto: string | null;
  readonly autorizado: boolean;
  /** La pregunta ya está a salvo; todavía se espera la respuesta. */
  readonly alGuardarla?: (pregunta: Mensaje) => void;
}

export function useEnviarMensaje(parametros: {
  readonly servicioCon: (autorizadoEnviar: boolean) => ServicioIa;
  readonly conversacionId: string | null;
}) {
  const repositorio = useRepositorioIa();
  const refrescar = useRefrescoDeIa();
  const cliente = useQueryClient();
  const { usuarioId } = useSincronizacion();
  const { servicioCon, conversacionId } = parametros;

  const esperar = (id: string, si: boolean): void => {
    cliente.setQueryData<readonly string[]>(clavesConsulta.esperando(usuarioId), (antes = []) => [
      ...antes.filter((otra) => otra !== id),
      ...(si ? [id] : []),
    ]);
  };

  const pedir = async (
    { texto, autorizado, alGuardarla }: Envio,
    alEsperar: (id: string) => void,
  ): Promise<ResultadoEnvio> => {
    const comun = { repositorio, servicio: servicioCon(autorizado) };
    if (texto !== null) {
      return enviarMensaje({
        ...comun,
        conversacionId,
        texto,
        alGuardarla: (pregunta) => {
          // Puesta aquí y no releída: abrir la conversación nueva no pasa por «cargando».
          cliente.setQueryData<readonly Mensaje[]>(
            clavesConsulta.mensajes(usuarioId, pregunta.conversacionId),
            (antes = []) => [...antes, pregunta],
          );
          alEsperar(pregunta.conversacionId);
          // Ya se puede volver a ella, aunque se cierre esto antes de que conteste.
          void cliente.invalidateQueries({ queryKey: clavesConsulta.conversaciones(usuarioId) });
          alGuardarla?.(pregunta);
        },
      });
    }
    if (conversacionId !== null) alEsperar(conversacionId);
    const contestado =
      conversacionId === null
        ? SIN_CONTESTAR
        : await contestarLoPendiente({ ...comun, conversacionId });
    return { conversacionId, pregunta: null, ...contestado };
  };

  return useMutation({
    mutationFn: async (envio: Envio): Promise<ResultadoEnvio> => {
      let esperada: string | null = null;
      try {
        return await pedir(envio, (id) => {
          esperada = id;
          esperar(id, true);
        });
      } finally {
        const contestada = esperada;
        if (contestada !== null) {
          // Con la respuesta ya leída: si no, un momento parecería que no la ha habido.
          void cliente
            .invalidateQueries({ queryKey: clavesConsulta.mensajes(usuarioId, contestada) })
            .finally(() => esperar(contestada, false));
        }
      }
    },
    // También si falla: puede haberse guardado una parte.
    onSettled: refrescar,
  });
}

export function useBorrarMemoria() {
  const repositorio = useRepositorioIa();
  const refrescar = useRefrescoDeIa();

  return useMutation({
    mutationFn: () => borrarMemoria(repositorio),
    onSettled: refrescar,
  });
}

/** Las listas del Modo Crisis, a punto mientras se lee la pantalla y no al enviar. */
export function usePrepararDeteccion(): void {
  useEffect(() => {
    const ratos = PREPARATIVOS.map((preparar, i) => setTimeout(preparar, 150 * (i + 1)));
    return () => ratos.forEach((rato) => clearTimeout(rato));
  }, []);
}
