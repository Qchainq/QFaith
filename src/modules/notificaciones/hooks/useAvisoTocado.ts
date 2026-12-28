// El aviso que alguien ha tocado, cuando ya se puede abrir.
//
// Se escucha desde la raíz y no desde la navegación: al tocar uno con la aplicación
// cerrada todavía no hay ni sesión comprobada ni pantallas. Quién puede verlo lo
// decide `decidirApertura`; aquí solo se espera o se olvida.
import { useCallback, useEffect, useState } from 'react';

import {
  decidirApertura,
  type AvisoTocado,
} from '@shared/services/notificaciones/aperturaDeNotificacion';
import type { ServicioNotificaciones } from '@shared/services/notificaciones/servicioNotificaciones';
import { useEstadoSesion } from '@shared/state/estadoSesion';

export interface AvisoPorAbrir {
  readonly tocado: AvisoTocado | null;
  /** Ya se ha abierto. */
  readonly alAbrirlo: () => void;
}

export function useAvisoTocado(servicio: ServicioNotificaciones): AvisoPorAbrir {
  const fase = useEstadoSesion((estado) => estado.fase);
  const [tocado, setTocado] = useState<AvisoTocado | null>(null);
  useEffect(() => servicio.alTocar(setTocado), [servicio]);
  const alAbrirlo = useCallback(() => setTocado(null), []);

  // Al arrancar todavía no se sabe si hay alguien dentro.
  if (tocado === null || fase === 'comprobando') return { tocado: null, alAbrirlo };

  const decision = decidirApertura({
    categoria: tocado.categoria,
    estado: {
      haySesion: fase === 'lista' || fase === 'bloqueada',
      // Un teléfono retirado cierra su sesión, y ahí ya no se llega.
      dispositivoAutorizado: true,
      // Los avisos de un teléfono son de lo que hay escrito en él.
      tienePermiso: true,
      // Con las claves cerradas no se puede mirar. Lo dice el módulo al abrirse.
      recursoExiste: true,
      desbloqueada: fase === 'lista',
    },
  });
  if (decision.abre) return { tocado, alAbrirlo };
  // Quien entre después puede ser otra persona. El bloqueo, en cambio, se espera.
  if (decision.motivo !== 'requiereDesbloqueo') setTocado(null);
  return { tocado: null, alAbrirlo };
}
