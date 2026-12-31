// Lo siguiente entra despacio, como quien pasa una hoja. Quieto si el teléfono pide menos
// movimiento.
import { useEffect, useState, type ReactNode } from 'react';
import { Animated } from 'react-native';

import { Tramo } from '@shared/components/Desplazable';
import { useTema } from '@shared/theme/ProveedorTema';
import { useMovimientoReducido } from '@shared/theme/useMovimientoReducido';

/** De qué lado viene: hacia delante, de la derecha; hacia atrás, de la izquierda. */
const RECORRE = 24;

export function Aparece({
  clave,
  haciaAtras = false,
  children,
}: {
  /** Al cambiar, vuelve a entrar. */
  readonly clave: string;
  readonly haciaAtras?: boolean;
  readonly children: ReactNode;
}) {
  const { movimiento, espaciado } = useTema();
  const quieto = useMovimientoReducido();
  const [avance] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (quieto) return;
    avance.setValue(0);
    Animated.timing(avance, {
      toValue: 1,
      duration: movimiento.duracion.lenta,
      useNativeDriver: true,
    }).start();
  }, [clave, avance, quieto, movimiento]);
  return (
    // Lo que se abre dentro se trae a la vista: necesita saber a qué altura está esto.
    <Tramo>
      <Animated.View
        style={{
          gap: espaciado.lg,
          opacity: avance,
          transform: [
            {
              translateX: avance.interpolate({
                inputRange: [0, 1],
                outputRange: [haciaAtras ? -RECORRE : RECORRE, 0],
              }),
            },
          ],
        }}
      >
        {children}
      </Animated.View>
    </Tramo>
  );
}
