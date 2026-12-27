// Superficie de cristal: la base visual de todas las tarjetas y barras.
//
// Es el único sitio donde se aplica el efecto Liquid Glass. Un componente que
// necesite una tarjeta usa esto, nunca sus propios estilos.
import { BlurView } from 'expo-blur';
import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTema } from '@shared/theme/ProveedorTema';
import type { espaciado } from '@shared/theme/tokens';

export interface PropsSuperficie {
  readonly children: ReactNode;
  /**
   * Cuánto se separa lo de dentro. Va aquí y no en `estilo`: el contenido es
   * hijo de otra vista, y un `gap` puesto en la de fuera no separa nada.
   */
  readonly separacion?: keyof typeof espaciado;
  readonly estilo?: StyleProp<ViewStyle>;
  /** `plana` no eleva ni proyecta sombra; sirve para fondos amplios. */
  readonly variante?: 'elevada' | 'plana';
}

export function Superficie({
  children,
  estilo,
  separacion = 'xs',
  variante = 'elevada',
}: PropsSuperficie) {
  const tema = useTema();

  return (
    <BlurView
      intensity={tema.cristal.intensidadDesenfoque}
      tint={tema.esOscuro ? 'dark' : 'light'}
      style={[
        styles.base,
        {
          borderRadius: tema.radios.lg,
          borderColor: tema.colores.cristalBorde,
          backgroundColor: tema.colores.cristal,
        },
        variante === 'elevada' && tema.cristal.sombra,
        estilo,
      ]}
    >
      {/* El margen interior es de la tarjeta, no de quien la usa: repartido por
          las pantallas, la mitad se quedaba con el texto pegado al borde. */}
      <View style={{ padding: tema.espaciado.md, gap: tema.espaciado[separacion] }}>
        {children}
      </View>
    </BlurView>
  );
}

const styles = StyleSheet.create({
  base: {
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
});
