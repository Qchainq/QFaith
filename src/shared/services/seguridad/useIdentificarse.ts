// Pedir a quien está delante que se identifique.
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { mensajeDeFallo } from '@shared/errores/fallos';

export interface Identificacion {
  readonly intentando: boolean;
  /** Clave de i18n de por qué no se ha abierto. */
  readonly claveError: string | null;
  readonly intentar: () => Promise<void>;
}

/**
 * `identificar` devuelve si es quien dice ser. Puede lanzar con el motivo ya clasificado.
 *
 * `alAparecer` lo pide sin esperar a que se pulse nada, para donde ya se ha pulsado algo que
 * lo anuncia. Una sola vez: quien lo cancela no puede encontrarse el diálogo volviendo a
 * salir en bucle.
 */
export function useIdentificarse(
  identificar: () => Promise<boolean>,
  { alAparecer = false }: { readonly alAparecer?: boolean } = {},
): Identificacion {
  const [intentando, setIntentando] = useState(false);
  const [claveError, setClaveError] = useState<string | null>(null);
  const enMarcha = useRef(false);

  const intentar = useCallback(async (): Promise<void> => {
    if (enMarcha.current) return;
    enMarcha.current = true;
    setIntentando(true);
    setClaveError(null);
    try {
      const esQuienDice = await identificar();
      if (!esQuienDice) setClaveError('seguridad.noIdentificado');
    } catch (causa) {
      setClaveError(mensajeDeFallo(causa));
    } finally {
      enMarcha.current = false;
      setIntentando(false);
    }
  }, [identificar]);

  // El sistema rechaza el diálogo si la aplicación no está en primer plano, y el
  // bloqueo puede saltar con ella en segundo plano. Entonces se espera.
  const yaSePidio = useRef(false);
  useEffect(() => {
    if (!alAparecer) return;
    const pedirUnaVez = (): void => {
      if (yaSePidio.current) return;
      yaSePidio.current = true;
      void intentar();
    };
    if (AppState.currentState === 'active') pedirUnaVez();
    const suscripcion = AppState.addEventListener('change', (estado) => {
      if (estado === 'active') pedirUnaVez();
    });
    return () => suscripcion.remove();
  }, [alAparecer, intentar]);

  return { intentando, claveError, intentar };
}
