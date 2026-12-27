// Lo que une los hábitos y las preferencias con el servicio de avisos.
//
// ── Por qué programar es un efecto y no una mutación ──────────────────────
//
// Porque no es algo que la persona pida, sino una consecuencia de otra cosa
// que pidió. Quien pausa un hábito no está pidiendo «reprograma mis avisos»;
// está pausando un hábito, y que los avisos se ajusten es lo que espera sin
// tener que pensarlo.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useReducer } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState } from 'react-native';

import { useHabitos } from '@modules/habitos/hooks/useHabitos';
import { guardarPreferencias } from '@shared/services/notificaciones/copiaPreferencias';
import { decidirAvisos } from '@shared/services/notificaciones/servicioNotificaciones';
import { useEstadoSesion } from '@shared/state/estadoSesion';

import { useNotificaciones, usePreferenciasDeAviso } from '../services/contextoNotificaciones';
import { recordatoriosDeHabitos, type HabitoConAviso } from '../use-cases/recordatoriosDeHabitos';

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

/** Mantiene programado lo que corresponde a los hábitos de ahora. */
export function useRecordatoriosDeHabitos(): void {
  const servicio = useNotificaciones();
  const cliente = useQueryClient();
  const preferencias = usePreferenciasDeAviso();
  const habitos = useHabitos().data?.habitos;
  const permiso = usePermisoNotificaciones().data;
  const abierta = useEstadoSesion((estado) => estado.fase === 'lista');
  const usuarioId = useEstadoSesion((estado) => estado.usuario?.id);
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
    if (usuarioId === undefined || preferencias === undefined) return;
    guardarPreferencias(usuarioId, preferencias).catch(() => {
      // Sin copia solo se pierde poder programar sin red.
    });
  }, [usuarioId, preferencias]);

  useEffect(() => {
    // **No saber no es lo mismo que «ninguno».** Mientras algo carga, o con
    // las claves cerradas, no se toca nada: programar «lo que hay» en ese
    // momento cancelaría todos los avisos.
    if (!abierta || habitos === undefined || preferencias === undefined) return;
    if (permiso === undefined) return;

    const pedidos = permiso === 'concedido' ? recordatoriosDeHabitos(habitos) : [];
    servicio.reprogramar(pedidos, preferencias).catch(() => {
      // Un fallo del sistema de avisos no puede tumbar ninguna pantalla. Se
      // vuelve a intentar en el siguiente cambio o al regresar.
    });
    // El idioma y los regresos no se usan, pero cambian lo que hay que pedir:
    // el texto se guarda ya traducido y la hora, en la zona de ese momento.
  }, [servicio, abierta, habitos, preferencias, permiso, idioma, regresos]);
}

/** Por qué un recordatorio no sonaría, o qué falta para que suene. */
export type SituacionDeAviso = 'apagados' | 'denegado' | 'silencio' | 'limite' | 'porPedir';

/**
 * Dice qué pasaría con el recordatorio de un hábito antes de guardarlo.
 *
 * Que alguien ponga un aviso que no va a sonar y nadie se lo diga es peor que
 * no poder ponerlo. `null` es que no hay nada que advertir.
 */
export function useSituacionDeAviso(): (habito: HabitoConAviso) => SituacionDeAviso | null {
  const preferencias = usePreferenciasDeAviso();
  const habitos = useHabitos().data?.habitos;
  const permiso = usePermisoNotificaciones().data;

  return useCallback(
    (habito) => {
      if (!habito.recordatorioActivo) return null;
      if (preferencias?.activas === false) return 'apagados';
      if (permiso === 'denegado') return 'denegado';

      if (preferencias !== undefined) {
        const otros: readonly HabitoConAviso[] = habitos ?? [];
        const quedarian = otros.some((otro) => otro.id === habito.id)
          ? otros.map((otro) => (otro.id === habito.id ? habito : otro))
          : [...otros, habito];
        const decisiones = decidirAvisos(recordatoriosDeHabitos(quedarian), preferencias);

        const suyo = decisiones.find(({ pedido }) => pedido.entidadId === habito.id);
        if (suyo?.motivo === 'notificaciones.errores.enSilencio') return 'silencio';
        // Pasarse del máximo puede callar este o uno más reciente: en los dos
        // casos hay que decirlo.
        if (decisiones.some(({ motivo }) => motivo === 'notificaciones.errores.limiteAlcanzado')) {
          return 'limite';
        }
      }

      return permiso === 'sinDecidir' ? 'porPedir' : null;
    },
    [preferencias, habitos, permiso],
  );
}
