// El botón «atrás» de Android.
//
// Sin atenderlo aquí lo atiende la navegación, que solo sabe de pantallas de la
// pila: desde un formulario saltaba a la portada, y lo escrito se perdía.
import { NavigationContext } from '@react-navigation/native';
import { createContext, useContext, useEffect, useRef } from 'react';
import { BackHandler } from 'react-native';

/**
 * Falso mientras hay algo tapando el contenido. Con la aplicación bloqueada las
 * pantallas siguen montadas debajo, y el botón no puede moverlas sin que nadie
 * lo vea.
 */
const ContextoALaVista = createContext(true);

export const ProveedorALaVista = ContextoALaVista.Provider;

export const useALaVista = (): boolean => useContext(ContextoALaVista);

/**
 * `alPulsar` devuelve si se ha encargado de la pulsación. Si no, pasa al
 * siguiente: la navegación y, al final, el sistema.
 */
export function useAtras(alPulsar: () => boolean): void {
  const navegacion = useContext(NavigationContext);
  const aLaVista = useALaVista();
  const actual = useRef<() => boolean>(() => false);

  useEffect(() => {
    // Las otras pestañas también siguen montadas. Solo responde la que se ve.
    actual.current = () => aLaVista && (navegacion?.isFocused() ?? true) && alPulsar();
  });

  // Una sola vez: el último en apuntarse es el primero en responder, y volver a
  // apuntarse en cada cambio alteraría el orden.
  useEffect(() => {
    const oyente = BackHandler.addEventListener('hardwareBackPress', () => actual.current());
    return () => oyente.remove();
  }, []);
}
