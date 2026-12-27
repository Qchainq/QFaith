// Lo que se puede pulsar responde al dedo, siempre igual (Documento 3): cede un
// poco y vuelve. Sin rebote, y quieto si el teléfono pide menos movimiento.
import { useRef, type ReactNode } from 'react';
import {
  Animated,
  Pressable,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { useMovimientoReducido } from '@shared/theme/useMovimientoReducido';
import { useTema } from '@shared/theme/ProveedorTema';

export interface PropsPulsable extends Omit<PressableProps, 'style' | 'children'> {
  readonly children: ReactNode;
  /** De la caja de fuera, la que ocupa sitio. */
  readonly estilo?: StyleProp<ViewStyle>;
  readonly estiloInterior?: StyleProp<ViewStyle>;
}

/** Menos de esto se lee como un salto y no como una respuesta. */
const HUNDIDO = 0.975;

export function Pulsable({
  children,
  estilo,
  estiloInterior,
  onPressIn,
  onPressOut,
  ...resto
}: PropsPulsable) {
  const tema = useTema();
  const quieto = useMovimientoReducido();
  const escala = useRef(new Animated.Value(1)).current;

  const animar = (destino: number): void => {
    if (quieto) return;
    Animated.timing(escala, {
      toValue: destino,
      duration: tema.movimiento.duracion.rapida,
      useNativeDriver: true,
    }).start();
  };

  return (
    <Animated.View style={[{ transform: [{ scale: escala }] }, estilo]}>
      <Pressable
        accessibilityRole="button"
        {...resto}
        onPressIn={(evento) => {
          animar(HUNDIDO);
          onPressIn?.(evento);
        }}
        onPressOut={(evento) => {
          animar(1);
          onPressOut?.(evento);
        }}
        style={estiloInterior}
      >
        {children}
      </Pressable>
    </Animated.View>
  );
}
