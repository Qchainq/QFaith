// La mancha de lo que se pulsa o está elegido: un degradado apenas visible y un filo de
// luz, como un cristal. Es la misma en un botón, una ficha y un segmento.
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet } from 'react-native';

import { useTema } from '@shared/theme/ProveedorTema';
import type { NombreBoton } from '@shared/theme/tokens';

export interface PropsRelleno {
  readonly color: NombreBoton;
  /** El de la caja, si no es redonda del todo. */
  readonly radio?: number;
}

/** Se pone la primera dentro de su caja, y la llena. */
export function Relleno({ color, radio }: PropsRelleno) {
  const { colores, radios } = useTema();
  return (
    <LinearGradient
      colors={colores.botones[color].degradado}
      style={[
        StyleSheet.absoluteFill,
        {
          borderRadius: radio ?? radios.completo,
          borderWidth: 1,
          borderColor: 'rgba(255, 255, 255, 0.26)',
          pointerEvents: 'none',
        },
      ]}
    />
  );
}
