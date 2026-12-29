// Qué hora es, sin que lo que depende de ella se quede atrás.
//
// «En 50 minutos» deja de ser verdad enseguida, y quien deja el teléfono en la mesa por la
// noche lo coge por la mañana en otro día.
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { diaDe } from '@shared/i18n/fechas';

const UN_MINUTO = 60_000;

/** Cambia al empezar cada minuto, y al volver a la aplicación. */
export function useAhora(): Date {
  const [ahora, setAhora] = useState(() => new Date());

  useEffect(() => {
    let reloj: ReturnType<typeof setTimeout>;
    const esperar = (): void => {
      reloj = setTimeout(mirar, UN_MINUTO - (Date.now() % UN_MINUTO));
    };
    const mirar = (): void => {
      setAhora(new Date());
      esperar();
    };
    esperar();
    const suscripcion = AppState.addEventListener('change', (estado) => {
      if (estado !== 'active') return;
      clearTimeout(reloj);
      mirar();
    });
    return () => {
      clearTimeout(reloj);
      suscripcion.remove();
    };
  }, []);

  return ahora;
}

/** El día en el huso del teléfono. */
export const elDiaDe = (ahora: Date): string => diaDe(ahora.toISOString());
