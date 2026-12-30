// Cuánto lleva algo que tarda, o cuántos días van de unos cuantos. Quieta y sin
// porcentaje: informa, no apremia.
import { View } from 'react-native';

import { useTema } from '@shared/theme/ProveedorTema';

export interface PropsBarraDeProgreso {
  /** Qué avanza, para quien no la ve. Ya traducido por quien llama. */
  readonly etiqueta: string;
  /** De 0 a 1. */
  readonly parte: number;
  /** Casi una raya, para lo que acompaña y no es lo que se mira. */
  readonly fina?: boolean;
}

export function BarraDeProgreso({ etiqueta, parte, fina = false }: PropsBarraDeProgreso) {
  const { colores, radios, enLaCabecera, tono } = useTema();
  const porCiento = Math.round(parte * 100);
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={etiqueta}
      accessibilityValue={{ min: 0, max: 100, now: porCiento }}
      style={{
        height: fina ? 3 : 6,
        borderRadius: radios.completo,
        backgroundColor: colores.separador,
        overflow: 'hidden',
      }}
    >
      <View
        style={{
          height: '100%',
          width: `${porCiento}%`,
          borderRadius: radios.completo,
          backgroundColor: enLaCabecera ? colores.tonos[tono].punto : colores.relleno,
        }}
      />
    </View>
  );
}
