// Si este teléfono tiene con qué identificar a alguien, para no decir que se bloquea cuando
// no se puede.
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { sePuedePedirIdentificarse } from '@shared/services/keys/almacenSeguro';

/** Mientras no se sepa, que sí: es lo que tiene casi todo el mundo. */
export function usePuedeIdentificarse(): boolean {
  const [puede, setPuede] = useState(true);
  useEffect(() => {
    let vivo = true;
    const mirar = (): void =>
      void sePuedePedirIdentificarse().then((ahora) => {
        if (vivo) setPuede(ahora);
      });
    mirar();
    // El código se pone en los ajustes del teléfono, y se vuelve aquí a ver si ya vale.
    const suscripcion = AppState.addEventListener('change', (estado) => {
      if (estado === 'active') mirar();
    });
    return () => {
      vivo = false;
      suscripcion.remove();
    };
  }, []);
  return puede;
}
