// Por dónde se va de algo que tiene pocas partes: una raya por cada una, y en dorado la que
// se está viendo.
//
// Con muchas no se pinta nada. Una barra que se llena hasta la que se mira diría que lo de antes
// está hecho, y en un plan se puede abrir la lectura cincuenta sin haber leído la primera.
import { View } from 'react-native';

import { useTema } from '@shared/theme/ProveedorTema';

export interface PropsTramos {
  /** Ya traducida por quien llama. */
  readonly etiqueta: string;
  readonly total: number;
  /** Cuántas quedan ya atrás, o cuáles están hechas si no se hacen por orden. */
  readonly hechos: number | ReadonlySet<number>;
  /** La que se está viendo. Empieza en 1. */
  readonly actual: number;
}

/** Con más, las rayas serían puntos. */
const CABEN = 14;

/** Si se van a pintar. Sin ellos, quien los pone tampoco les guarda sitio. */
export const cabenTramos = (total: number): boolean => total <= CABEN;

export function Tramos({ etiqueta, total, hechos, actual }: PropsTramos) {
  const { colores, espaciado, radios, enLaCabecera, tono } = useTema();
  if (!cabenTramos(total)) return null;
  const hecha = (numero: number): boolean =>
    typeof hechos === 'number' ? numero <= hechos : hechos.has(numero);
  const color = (numero: number): string => {
    if (numero === actual) return enLaCabecera ? colores.tonos[tono].punto : colores.relleno;
    return hecha(numero) ? colores.textoSecundario : colores.separador;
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
