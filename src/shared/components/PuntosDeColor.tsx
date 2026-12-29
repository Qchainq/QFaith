// Los puntitos que dicen, debajo de un día, de qué tiene. Ocupan lo mismo aunque no haya.
import { View } from 'react-native';

import { useTema } from '@shared/theme/ProveedorTema';
import type { NombreTinte } from '@shared/theme/tokens';

const LADO = 5;
/** Más ya no se cuentan de un vistazo, ni caben. */
export const PUNTOS_COMO_MUCHO = 3;

export interface PropsPuntosDeColor {
  readonly tintes: readonly NombreTinte[];
  /** El día está elegido, y su fondo es del color de acento. */
  readonly sobreAcento?: boolean;
}

export function PuntosDeColor({ tintes, sobreAcento = false }: PropsPuntosDeColor) {
  const { colores, radios } = useTema();
  return (
    <View style={{ flexDirection: 'row', gap: 3, height: LADO }}>
      {tintes.slice(0, PUNTOS_COMO_MUCHO).map((tinte, i) => (
        <View
          key={i}
          style={{
            width: LADO,
            height: LADO,
            borderRadius: radios.completo,
            backgroundColor: sobreAcento ? colores.acentoContraste : colores.tintes[tinte].color,
          }}
        />
      ))}
    </View>
  );
}
