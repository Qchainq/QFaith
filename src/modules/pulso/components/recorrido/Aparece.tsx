// Cada parte aparece despacio, como quien pasa una hoja. Quien ha pedido menos movimiento la
// encuentra ya puesta. Se monta con su clave: una nueva, vuelve a aparecer.
import { useEffect, useState, type ReactNode } from 'react';
import { Animated, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';

import { useTema } from '@shared/theme/ProveedorTema';
import { useMovimientoReducido } from '@shared/theme/useMovimientoReducido';

export interface PropsAparece {
  readonly children: ReactNode;
  readonly estilo?: StyleProp<ViewStyle>;
  readonly alMedir?: (evento: LayoutChangeEvent) => void;
}

export function Aparece({ children, estilo, alMedir }: PropsAparece) {
  const { movimiento } = useTema();
  const quieto = useMovimientoReducido();
  const [opacidad] = useState(() => new Animated.Value(quieto ? 1 : 0));
  useEffect(() => {
    if (quieto) {
      opacidad.setValue(1);
      return undefined;
    }
    const aparecer = Animated.timing(opacidad, {
      toValue: 1,
      duration: movimiento.duracion.lenta,
      useNativeDriver: true,
    });
    aparecer.start();
    return () => aparecer.stop();
  }, [opacidad, quieto, movimiento]);
  return (
    <Animated.View onLayout={alMedir} style={[estilo, { opacity: opacidad }]}>
      {children}
    </Animated.View>
  );
}
