// Superficie de cristal: la base visual de todas las tarjetas y barras.
//
// Es el único sitio donde se aplica el efecto Liquid Glass. Un componente que
// necesite una tarjeta usa esto, nunca sus propios estilos.
//
// Son dos cajas: la de dentro recorta el desenfoque a las esquinas, y lo que
// recorta se come también la sombra. Por eso la sombra va en la de fuera.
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
  /** Entre el borde y el contenido. */
  readonly relleno?: keyof typeof espaciado;
  readonly estilo?: StyleProp<ViewStyle>;
  /** `plana` no eleva ni proyecta sombra; sirve para fondos amplios. */
  readonly variante?: 'elevada' | 'plana';
}

export function Superficie({
  children,
  estilo,
  separacion = 'xs',
  relleno = 'ml',
  variante = 'elevada',
}: PropsSuperficie) {
  const tema = useTema();
  const esquinas = { borderRadius: tema.radios.lg };

  return (
    <View
      style={[
        esquinas,
        variante === 'elevada' && { boxShadow: tema.colores.sombraTarjeta },
        estilo,
      ]}
    >
      <BlurView
        intensity={tema.cristal.intensidadDesenfoque}
        tint={tema.esOscuro ? 'dark' : 'light'}
        style={[styles.cristal, esquinas, { borderColor: tema.colores.cristalBorde }]}
      >
        {/* El margen interior es de la tarjeta, no de quien la usa: repartido por
            las pantallas, la mitad se quedaba con el texto pegado al borde. */}
        <View
          style={{
            flexGrow: 1,
            backgroundColor: tema.colores.cristal,
            padding: tema.espaciado[relleno],
            gap: tema.espaciado[separacion],
          }}
        >
          {children}
        </View>
      </BlurView>
    </View>
  );
}

const styles = StyleSheet.create({
  // Llena la de fuera: en una fila de tarjetas, todas llegan a la misma altura.
  cristal: { borderWidth: 1, overflow: 'hidden', flexGrow: 1 },
});
