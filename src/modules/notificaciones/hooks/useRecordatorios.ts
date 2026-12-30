// Lo que une lo que se quiere recordar y las preferencias con el servicio de avisos.
//
// ── Por qué programar es un efecto y no una mutación ──────────────────────
//
// Porque no es algo que la persona pida, sino una consecuencia de otra cosa
// que pidió. Quien pausa un hábito no está pidiendo «reprograma mis avisos»;
// está pausando un hábito, y que los avisos se ajusten es lo que espera sin
// tener que pensarlo.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useReducer } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState } from 'react-native';

import { useApuntes } from '@modules/agenda/hooks/useAgenda';
import { useHabitos } from '@modules/habitos/hooks/useHabitos';
import { usePeticionesConAviso } from '@modules/oracion/hooks/useOracion';
import { usePersonas } from '@modules/personas/hooks/usePersonas';
import { usePredicaciones } from '@modules/predicaciones/hooks/usePredicaciones';
import { useAccionesConAviso } from '@modules/sermones/hooks/useSermones';
import type { Detalle } from '@shared/services/notificaciones/contenidoVisible';
import { esEspiritual } from '@shared/services/notificaciones/politica';
import {
  decidirAvisos,
  type RecordatorioPedido,
} from '@shared/services/notificaciones/servicioNotificaciones';
import { useEstadoSesion } from '@shared/state/estadoSesion';

import { useNotificaciones, usePreferenciasDeAviso } from '../services/contextoNotificaciones';
import { recordatorioDeAccion, recordatorioDePeticion } from '../use-cases/recordatoriosConAviso';
import { recordatoriosDeAgenda } from '../use-cases/recordatoriosDeAgenda';
import { recordatoriosDeHabitos } from '../use-cases/recordatoriosDeHabitos';

const CLAVE_PERMISO = ['notificaciones', 'permiso'] as const;

/** El permiso del sistema, sin pedirlo. */
export function usePermisoNotificaciones() {
  const servicio = useNotificaciones();
  return useQuery({ queryKey: CLAVE_PERMISO, queryFn: servicio.permiso });
}

/**
 * Pide el permiso del sistema.
 *
 * Solo tras explicar para qué, con la explicación en pantalla (Documento 13):
 * quien ve el diálogo sin contexto dice que no, y no hay segunda oportunidad.
 */
export function usePedirPermisoNotificaciones() {
  const servicio = useNotificaciones();
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: servicio.pedirPermiso,
    onSuccess: (permiso) => cliente.setQueryData(CLAVE_PERMISO, permiso),
  });
}

/** Uno de muestra, con el aspecto y el sonido de los de verdad. */
export function useProbarAviso() {
  const servicio = useNotificaciones();
  return useMutation({ mutationFn: (detalle: Detalle) => servicio.probar(detalle) });
}

/**
 * Todo lo que alguien ha pedido que se le recuerde, o `undefined` mientras falte
 * algo por leer. Si entre todos pasan del máximo, suenan antes los primeros.
 *
 * Se da cómo saberlo y no la lista: de lo que se repite en la agenda se piden las próximas
 * veces, y cuáles son depende de cuándo se pregunte.
 */
type LoPedido = (ahora: Date) => readonly RecordatorioPedido[];
function usePedidos(): LoPedido | undefined {
  const habitos = useHabitos().data?.habitos;
  const peticiones = usePeticionesConAviso().data;
  const acciones = useAccionesConAviso().data;
  const apuntes = useApuntes().data?.apuntes;
  const personas = usePersonas().data?.todos;
  const predicaciones = usePredicaciones().data?.todos;
  return useMemo(
    () =>
      habitos === undefined ||
      peticiones === undefined ||
      acciones === undefined ||
      apuntes === undefined ||
      personas === undefined ||
      predicaciones === undefined
        ? undefined
        : (ahora) =>
            [
              ...recordatoriosDeHabitos(habitos),
              ...peticiones.map(recordatorioDePeticion),
              ...acciones.map(recordatorioDeAccion),
              ...recordatoriosDeAgenda({ apuntes, personas, predicaciones }, ahora),
            ].filter((pedido) => pedido !== undefined),
    [habitos, peticiones, acciones, apuntes, personas, predicaciones],
  );
}

/**
 * Si hay recordatorios puestos que no van a sonar porque a este teléfono nunca se le ha
 * preguntado.
 *
 * Pasa al estrenar teléfono o al reinstalar: lo escrito vuelve de la nube, pero el permiso
 * no, y solo se pide al guardar algo nuevo. Quien ya dijo que no, no cuenta: decidió.
 */
export function useFaltaPermiso(): boolean {
  const pedidos = usePedidos();
  const permiso = usePermisoNotificaciones().data;
  const preferencias = usePreferenciasDeAviso();
  return useMemo(() => {
    if (permiso !== 'sinDecidir' || preferencias === undefined) return false;
    // Uno que ya pasó o que cae en silencio no sonaría tampoco con permiso.
    return decidirAvisos(pedidos?.(new Date()) ?? [], preferencias).some(
      ({ motivo }) => motivo === undefined,
    );
  }, [permiso, preferencias, pedidos]);
}

/** Mantiene programado lo que hay que recordar ahora. */
export function useRecordatorios(): void {
  const servicio = useNotificaciones();
  const cliente = useQueryClient();
  const preferencias = usePreferenciasDeAviso();
  const pedidos = usePedidos();
  const permiso = usePermisoNotificaciones().data;
  const abierta = useEstadoSesion((estado) => estado.fase === 'lista');
  const idioma = useTranslation().i18n.language;

  // Fuera de la aplicación pueden cambiar el permiso y la zona horaria sin que
  // nadie avise, así que cada vez que se regresa se mira y se reprograma.
  const [regresos, contarRegreso] = useReducer((veces: number) => veces + 1, 0);
  useEffect(() => {
    const suscripcion = AppState.addEventListener('change', (estado) => {
      if (estado !== 'active') return;
      void cliente.invalidateQueries({ queryKey: CLAVE_PERMISO });
      contarRegreso();
    });
    return () => suscripcion.remove();
  }, [cliente]);

  useEffect(() => {
    // **No saber no es lo mismo que «ninguno».** Mientras algo carga, o con
    // las claves cerradas, no se toca nada: programar «lo que hay» en ese
    // momento cancelaría todos los avisos.
    if (!abierta || pedidos === undefined || preferencias === undefined) return;
    if (permiso === undefined) return;

    const loPedido = permiso === 'concedido' ? pedidos(new Date()) : [];
    servicio.reprogramar(loPedido, preferencias).catch(() => {
      // Un fallo del sistema de avisos no puede tumbar ninguna pantalla. Se
      // vuelve a intentar en el siguiente cambio o al regresar.
    });
    // El idioma y los regresos no se usan, pero cambian lo que hay que pedir:
    // el texto se guarda ya traducido y la hora, en la zona de ese momento.
  }, [servicio, abierta, pedidos, preferencias, permiso, idioma, regresos]);
}

/** Por qué un recordatorio no sonaría, o qué falta para que suene. */
export type SituacionDeAviso =
  'apagados' | 'denegado' | 'pasado' | 'silencio' | 'limite' | 'porPedir';

/**
 * Dice qué pasaría con un recordatorio encendido antes de guardarlo.
 *
 * Que alguien ponga un aviso que no va a sonar y nadie se lo diga es peor que
 * no poder ponerlo. `null` es que no hay nada que advertir.
 */
export function useSituacionDeAviso(): (
  pedido: RecordatorioPedido | undefined,
) => SituacionDeAviso | null {
  const preferencias = usePreferenciasDeAviso();
  const pedidos = usePedidos();
  const permiso = usePermisoNotificaciones().data;

  return useCallback(
    (este) => {
      if (preferencias?.activas === false) return 'apagados';
      if (permiso === 'denegado') return 'denegado';

      if (preferencias !== undefined && este !== undefined) {
        const esEste = ({ entidadId }: RecordatorioPedido) => entidadId === este.entidadId;
        // Lo que no es espiritual no cuenta para el máximo, así que lo demás le da igual.
        const otros = esEspiritual(este.categoria) ? (pedidos?.(new Date()) ?? []) : [];
        const quedarian = otros.some(esEste)
          ? otros.map((otro) => (esEste(otro) ? este : otro))
          : [...otros, este];
        const decisiones = decidirAvisos(quedarian, preferencias);

        const suyo = decisiones.find(({ pedido }) => esEste(pedido));
        if (suyo?.motivo === 'notificaciones.errores.yaPaso') return 'pasado';
        if (suyo?.motivo === 'notificaciones.errores.enSilencio') return 'silencio';
        // Pasarse del máximo puede callar este o uno más reciente: en los dos
        // casos hay que decirlo.
        if (decisiones.some(({ motivo }) => motivo === 'notificaciones.errores.limiteAlcanzado')) {
          return 'limite';
        }
      }

      return permiso === 'sinDecidir' || permiso === 'aplazado' ? 'porPedir' : null;
    },
    [preferencias, pedidos, permiso],
  );
}
