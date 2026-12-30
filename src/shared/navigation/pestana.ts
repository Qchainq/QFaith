// Tocar la pestaña en la que ya se está: se vuelve a la portada del módulo.
//
// Inicio es una pila y lo hace solo. Un módulo que cambia de vista por su cuenta tiene que
// enterarse aquí.
import { NavigationContext } from '@react-navigation/native';
import { useContext, useEffect, useRef } from 'react';

/** Fuera de la barra, en una prueba, no hace nada. */
export function useOtraVezLaPestana(alTocar: () => void): void {
  const navegacion = useContext(NavigationContext);
  const actual = useRef(alTocar);
  useEffect(() => {
    actual.current = alTocar;
  });
  useEffect(
    () =>
      navegacion?.addListener('tabPress' as never, () => {
        // Al llegar desde otra pestaña se encuentra lo que se dejó.
        if (navegacion.isFocused()) actual.current();
      }),
    [navegacion],
  );
}
