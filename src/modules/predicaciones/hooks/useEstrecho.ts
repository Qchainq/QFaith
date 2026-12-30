// Si lo ancho no da para poner una cosa al lado de otra: un teléfono pequeño, la letra
// grande, o las dos.
import { useWindowDimensions } from 'react-native';

/** Lo que tiene que medir la pantalla, contado con la letra de siempre. */
const ANCHO_HOLGADO = 280;

export const useEstrecho = (): boolean => {
  const { width, fontScale } = useWindowDimensions();
  return width / fontScale < ANCHO_HOLGADO;
};
