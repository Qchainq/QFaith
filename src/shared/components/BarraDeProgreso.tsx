// Cuánto lleva algo que tarda. Quieta y sin porcentaje: informa, no apremia.
import { View } from 'react-native';

import { useTema } from '@shared/theme/ProveedorTema';

export interface PropsBarraDeProgreso {
  /** Qué avanza, para quien no la ve. Ya traducido por quien llama. */
  readonly etiqueta: string;
  /** De 0 a 1. */
  readonly parte: number;
}

export function BarraDeProgreso({ etiqueta, parte }: PropsBarraDeProgreso) {
  const tema = useTema();
  const porCiento = Math.round(parte * 100);
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={etiqueta}
      accessibilityValue={{ min: 0, max: 100, now: porCiento }}
      style={{
        height: 4,
        borderRadius: tema.radios.completo,
        backgroundColor: tema.colores.separador,
        overflow: 'hidden',
      }}
    >
      <View
        style={{
          height: '100%',
          width: `${porCiento}%`,
          borderRadius: tema.radios.completo,
          backgroundColor: tema.colores.acento,
        }}
      />
    </View>
  );
}
