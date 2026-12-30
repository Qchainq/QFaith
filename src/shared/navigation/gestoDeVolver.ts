// Volver deslizando el dedo desde el borde, como en cualquier aplicación del iPhone.
//
// En una pila lo hace el sistema. Una pestaña que cambia de vista por su cuenta no es una
// pila, y ahí el gesto no hacía nada: quien no busca la flecha se quedaba dentro.
import { NavigationContext } from '@react-navigation/native';
import { useContext, useEffect, useRef, useState } from 'react';
import { PanResponder, Platform, type GestureResponderHandlers } from 'react-native';

/** Lo ancho del borde. Más adentro, deslizar es de lo que haya en la pantalla. */
const BORDE = 28;
/** Antes de esto puede ser un toque que ha temblado. */
const SE_MUEVE = 8;
const TIRON = 56;

/** `volver` devuelve si había a dónde. `null` si aquí ya lo hace el sistema. */
export function useGestoDeVolver(volver: () => boolean): GestureResponderHandlers | null {
  const navegacion = useContext(NavigationContext);
  const actual = useRef(volver);
  useEffect(() => {
    actual.current = volver;
  });
  // Se crea una vez, y lo que hace cambia en cada vista.
  const [gesto] = useState(() =>
    PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_evento, { dx, dy, moveX, numberActiveTouches }) =>
        numberActiveTouches === 1 && moveX - dx <= BORDE && dx > SE_MUEVE && dx > Math.abs(dy) * 2,
      onPanResponderTerminationRequest: () => false,
      onPanResponderRelease: (_evento, { dx, dy }) => {
        if (dx > TIRON && dx > Math.abs(dy)) actual.current();
      },
    }),
  );
  if (Platform.OS !== 'ios' || navegacion?.getState()?.type === 'stack') return null;
  return gesto.panHandlers;
}
