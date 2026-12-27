// Da el servicio de notificaciones a las pantallas.
//
// Lo piden a este contexto y nunca lo construyen: si lo construyeran, cada una
// elegiría su propio puerto y la política dejaría de ser una sola. El servicio
// llega de fuera, de la raíz, porque cerrar sesión también lo necesita y para
// entonces este proveedor ya no está montado.
import { useQuery } from '@tanstack/react-query';
import { createContext, useContext, useMemo, type ReactNode } from 'react';

import { useAjustes } from '@modules/perfil/hooks/usePerfil';
import type { Ajustes } from '@modules/perfil/models/perfil';
import { leerPreferencias } from '@shared/services/notificaciones/copiaPreferencias';
import { limitesValidos } from '@shared/services/notificaciones/politica';
import type {
  Preferencias,
  ServicioNotificaciones,
} from '@shared/services/notificaciones/servicioNotificaciones';
import { useEstadoSesion } from '@shared/state/estadoSesion';

const Contexto = createContext<ServicioNotificaciones | undefined>(undefined);

export function ProveedorNotificaciones({
  servicio,
  children,
}: {
  readonly servicio: ServicioNotificaciones;
  readonly children: ReactNode;
}) {
  return <Contexto.Provider value={servicio}>{children}</Contexto.Provider>;
}

export function useNotificaciones(): ServicioNotificaciones {
  const servicio = useContext(Contexto);
  if (servicio === undefined) {
    throw new Error('useNotificaciones debe usarse dentro de ProveedorNotificaciones');
  }
  return servicio;
}

/**
 * Preferencias a partir de lo que el perfil guarda.
 *
 * Único punto de traducción entre los ajustes —que son del perfil y viajan
 * con la persona— y lo que la política de notificaciones necesita.
 */
export function preferenciasDesdePerfil(ajustes: Ajustes): Preferencias {
  return {
    activas: ajustes.notificaciones,
    detalle: ajustes.detalleNotificacion,
    silencio: { desdeMinuto: ajustes.silencioDesde, hastaMinuto: ajustes.silencioHasta },
    // Se recortan aquí aunque el caso de uso ya lo haga al guardar: es la
    // última puerta antes de programar, y lo que llega del servidor no tiene
    // por qué haber pasado por el caso de uso.
    limites: limitesValidos({
      espiritualesAlDia: ajustes.maxEspiritualesAlDia,
      resumenesAlDia: ajustes.maxResumenesAlDia,
      promocionalesALaSemana: ajustes.maxPromocionalesALaSemana,
    }),
    aceptaPromocionales: ajustes.aceptaPromocionales,
  };
}

/**
 * Lo que la persona ha elegido, o lo último que se supo si no hay red.
 *
 * `undefined` mientras no se sepa nada, que no es lo mismo que «apagados».
 */
export function usePreferenciasDeAviso(): Preferencias | undefined {
  const { data: ajustes } = useAjustes();
  const usuarioId = useEstadoSesion((estado) => estado.usuario?.id ?? '');
  const { data: copia } = useQuery({
    queryKey: ['notificaciones', usuarioId, 'preferencias'],
    queryFn: () => leerPreferencias(usuarioId),
  });
  return useMemo(
    () => (ajustes === undefined ? (copia ?? undefined) : preferenciasDesdePerfil(ajustes)),
    [ajustes, copia],
  );
}
