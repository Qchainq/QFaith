// Por dónde se va de algo que tiene pocas partes: una raya por cada una, y en dorado la que
// se está viendo.
import { View } from 'react-native';

import { BarraDeProgreso } from '@shared/components/BarraDeProgreso';
import { useTema } from '@shared/theme/ProveedorTema';

export interface PropsTramos {
  /** Ya traducida por quien llama. */
  readonly etiqueta: string;
  readonly total: number;
  /** Cuántas quedan ya atrás. */
  readonly hechos: number;
  /** La que se está viendo. Empieza en 1. */
  readonly actual: number;
}

/** Con más, las rayas serían puntos. */
const CABEN = 14;

export function Tramos({ etiqueta, total, hechos, actual }: PropsTramos) {
  const { colores, espaciado, radios, enLaCabecera, tono } = useTema();
  if (total > CABEN) return <BarraDeProgreso etiqueta={etiqueta} parte={actual / total} />;
  const color = (numero: number): string => {
    if (numero === actual) return enLaCabecera ? colores.tonos[tono].punto : colores.relleno;
    return numero <= hechos ? colores.textoSecundario : colores.separador;
  };
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={etiqueta}
      accessibilityValue={{ min: 0, max: total, now: actual }}
      style={{ flexDirection: 'row', gap: espaciado.xs + 2 }}
    >
      {Array.from({ length: total }, (_, i) => (
        <View
          key={i}
          style={{
            flex: 1,
            height: 5,
            borderRadius: radios.completo,
            backgroundColor: color(i + 1),
          }}
        />
      ))}
    </View>
  );
}
