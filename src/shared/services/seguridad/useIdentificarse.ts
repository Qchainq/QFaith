// Pedir a quien está delante que se identifique.
//
// Se pide solo al aparecer la pantalla, para que abrir sea mirar el teléfono y
// no pulsar un botón cada vez. Una sola vez: quien lo cancela no puede
// encontrarse el diálogo volviendo a salir en bucle.
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { esErrorApp } from '@shared/errores/erroresApp';

export interface Identificacion {
  readonly intentando: boolean;
  /** Clave de i18n de por qué no se ha abierto. */
  readonly claveError: string | null;
  readonly intentar: () => Promise<void>;
}

/** `identificar` devuelve si es quien dice ser. Puede lanzar con el motivo ya clasificado. */
export function useIdentificarse(identificar: () => Promise<boolean>): Identificacion {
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
      setClaveError(esErrorApp(causa) ? causa.claveMensaje : 'errores.generico');
    } finally {
      enMarcha.current = false;
      setIntentando(false);
    }
  }, [identificar]);

  // El sistema rechaza el diálogo si la aplicación no está en primer plano, y el
  // bloqueo puede saltar con ella en segundo plano. Entonces se espera.
  const yaSePidio = useRef(false);
  useEffect(() => {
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
  }, [intentar]);

  return { intentando, claveError, intentar };
}
