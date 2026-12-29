// La tarjeta: la base de casi todo lo que hay en una pantalla.
//
// Es el único sitio donde se decide su forma. Un componente que necesite una
// tarjeta usa esto, nunca sus propios estilos.
import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import { useTema } from '@shared/theme/ProveedorTema';
import type { espaciado, NombreTinte } from '@shared/theme/tokens';

export interface PropsSuperficie {
  readonly children: ReactNode;
  /** Cuánto se separa lo de dentro. */
  readonly separacion?: keyof typeof espaciado;
  /** Entre el borde y el contenido. */
  readonly relleno?: keyof typeof espaciado;
  readonly estilo?: StyleProp<ViewStyle>;
  /** De color, y entonces sin sombra: ya se distingue del fondo. */
  readonly tinte?: NombreTinte;
}

export function Superficie({
  children,
  estilo,
  separacion = 'xs',
  relleno = 'ml',
  tinte,
}: PropsSuperficie) {
  const { colores, espaciado, radios } = useTema();
  return (
    <View
      style={[
        {
          borderRadius: radios.lg,
          padding: espaciado[relleno],
          gap: espaciado[separacion],
          backgroundColor: tinte === undefined ? colores.fondoElevado : colores.tintes[tinte].fondo,
        },
        tinte === undefined ? { boxShadow: colores.sombraTarjeta } : null,
        estilo,
      ]}
    >
      {children}
    </View>
  );
}
