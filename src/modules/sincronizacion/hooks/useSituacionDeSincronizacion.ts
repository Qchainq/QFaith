// En qué punto está lo que se escribe aquí respecto a la nube (Documento 7).
import { useCopiaEnLaNube } from '@modules/perfil/hooks/usePerfil';
import { useEstadoSincronizacion, type PorTraer } from '@shared/state/estadoSincronizacion';

import { usePuedeSincronizar } from './usePuedeSincronizar';

export type SituacionDeSincronizacion =
  | {
      readonly en:
        'apagada' | 'esperaWifi' | 'sincronizando' | 'pendiente' | 'sinConexion' | 'error';
    }
  | { readonly en: 'alDia'; readonly desde: string }
  /** Un teléfono nuevo al que no ha llegado todo. */
  | { readonly en: 'porTraer'; readonly por: PorTraer };

/** `null` mientras no haya nada que decir: recién abierta, o sin conocer sus ajustes. */
export function useSituacionDeSincronizacion(usuarioId: string): SituacionDeSincronizacion | null {
  const { seSabe, encendida } = useCopiaEnLaNube(usuarioId);
  const puede = usePuedeSincronizar(usuarioId);
  const { fase, porSubir, porTraer, ultimaCorrecta, claveError } = useEstadoSincronizacion();

  if (!seSabe) return null;
  // Antes que nada: «sincronizado aquí» o «solo en este teléfono» negarían lo que hay arriba.
  if (porTraer !== null) return { en: 'porTraer', por: porTraer };
  if (!encendida) return { en: 'apagada' };
  if (!puede) return { en: 'esperaWifi' };
  // Se pregunta cada poco aunque no haya nada que mover. Decirlo cada vez sería un
  // parpadeo que no informa de nada.
  if (fase === 'sincronizando' && (porSubir || ultimaCorrecta === null)) {
    return { en: 'sincronizando' };
  }
  if (porSubir) return { en: 'pendiente' };
  if (claveError !== null) {
    return { en: claveError === 'errores.sinConexion' ? 'sinConexion' : 'error' };
  }
  return ultimaCorrecta === null ? null : { en: 'alDia', desde: ultimaCorrecta };
}
