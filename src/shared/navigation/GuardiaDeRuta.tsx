// Impide que una pantalla de la pila se cierre sin preguntarle.
//
// Hay formas de salir que no pasan por ningún botón de la pantalla: el gesto de
// deslizar desde el borde y tocar la pestaña en la que ya se está.
import { NavigationContext, usePreventRemove } from '@react-navigation/native';
import { useContext } from 'react';

/** Un paso atrás. Cualquier otra acción lleva a un sitio concreto. */
const PASO_ATRAS: ReadonlySet<string> = new Set(['GO_BACK', 'POP']);

export interface PropsGuardiaDeRuta {
  readonly cerrada: boolean;
  /** `seguir` completa la salida que se ha parado. */
  readonly alSalir: (seguir: () => void, esPasoAtras: boolean) => void;
}

/** Solo dentro de una pantalla de la navegación: fuera no hay ruta que vigilar. */
export function GuardiaDeRuta({ cerrada, alSalir }: PropsGuardiaDeRuta) {
  const navegacion = useContext(NavigationContext);
  usePreventRemove(cerrada, ({ data: { action } }) =>
    alSalir(() => navegacion?.dispatch(action), PASO_ATRAS.has(action.type)),
  );
  return null;
}
