import { NavigationContext } from '@react-navigation/native';
import { useContext, useEffect } from 'react';

/**
 * Avisa cuando una pantalla de la pila vuelve a estar delante. Sigue montada mientras se
 * abre otra encima, así que no se entera sola de lo que se haya cambiado en ella.
 *
 * `accion` tiene que ser siempre la misma función. Fuera de la navegación no hace nada.
 */
export function useAlVolverAVerse(accion: () => void): void {
  const navegacion = useContext(NavigationContext);
  useEffect(() => navegacion?.addListener('focus', accion), [navegacion, accion]);
}
