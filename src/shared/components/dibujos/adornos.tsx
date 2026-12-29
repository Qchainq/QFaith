// Los dos adornos de las cabeceras: el arco del sol, que asoma por la esquina, y la loma.
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { useTema } from '@shared/theme/ProveedorTema';

/** Un dibujo no dice nada que no diga el texto de al lado. */
export const CALLADO = {
  accessibilityElementsHidden: true,
  importantForAccessibility: 'no-hide-descendants',
} as const;

const LADO = 132;
const RADIO = 95;
/** Lo que ocupa a la altura del título, contando el punto. */
export const LADO_DEL_ARCO = 94;

/**
 * El centro cae en el borde de la derecha: se ve media órbita. `arriba` es donde empieza
 * la fila de botones, y desde ahí se coloca.
 */
export function Orbita({
  arriba,
  alta = false,
}: {
  readonly arriba: number;
  readonly alta?: boolean;
}) {
  const { colores, tono } = useTema();
  const { linea, punto } = colores.tonos[tono];
  // Baja, el punto va a la izquierda del arco; alta, asoma por encima de la loma.
  const [cx, cy] = alta ? [LADO - 26, 128] : [LADO, 134];
  const angulo = alta ? (252 * Math.PI) / 180 : (209 * Math.PI) / 180;
  return (
    <View {...CALLADO} style={[styles.esquina, { top: arriba, width: LADO, height: 260 }]}>
      <Svg width={LADO} height={260}>
        <Circle cx={cx} cy={cy} r={RADIO} stroke={linea} strokeWidth={1} fill="none" />
        <Circle
          cx={cx + RADIO * Math.cos(angulo)}
          cy={cy + RADIO * Math.sin(angulo)}
          r={9}
          fill={punto}
        />
      </Svg>
    </View>
  );
}

export const ALTO_OLA = 20;

const OLA =
  'M0 14 C6.5 12.6 26 7.6 39 5.5 C52 3.4 65 2.2 78 1.5 C91 0.8 104 0.7 117 1 ' +
  'C130 1.3 143 2.3 156 3.5 C169 4.7 182 6.6 195 8 C208 9.4 221 11.4 234 12 ' +
  'C247 12.6 260 12.2 273 11.5 C286 10.8 299 9 312 7.5 C325 6 338 3.4 351 2.5 ' +
  'C364 1.6 383.5 2.1 390 2 L390 20 L0 20 Z';

/** Pegada al borde de abajo de la cabecera. Se estira a lo ancho, no a lo alto. */
export function Ola() {
  const { colores, tono } = useTema();
  return (
    <View {...CALLADO} style={styles.abajo}>
      <Svg width="100%" height={ALTO_OLA} viewBox="0 0 390 20" preserveAspectRatio="none">
        <Path d={OLA} fill={colores.tonos[tono].ola} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  esquina: { position: 'absolute', right: 0, pointerEvents: 'none' },
  // Un punto por debajo: en algunas pantallas quedaría una raya entre la loma y el borde.
  abajo: { position: 'absolute', left: 0, right: 0, bottom: -0.5, pointerEvents: 'none' },
});
