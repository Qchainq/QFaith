// Si esta pantalla es la que se está viendo.
//
// Las otras pestañas y lo que queda debajo en la pila siguen montadas: sin preguntarlo,
// una pantalla que no se ve decidiría el color de la hora del teléfono.
import { NavigationContext } from '@react-navigation/native';
import { useCallback, useContext, useSyncExternalStore } from 'react';

/** Fuera de la navegación solo hay una pantalla, y es esa. */
export function useEstaDelante(): boolean {
  const navegacion = useContext(NavigationContext);
  const suscribir = useCallback(
    (avisar: () => void) => {
      const alLlegar = navegacion?.addListener('focus', avisar);
      const alIrse = navegacion?.addListener('blur', avisar);
      return () => {
        alLlegar?.();
        alIrse?.();
      };
    },
    [navegacion],
  );
  return useSyncExternalStore(suscribir, () => navegacion?.isFocused() ?? true);
}
