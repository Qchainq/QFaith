// Las piedras del Memorial, apiladas «para que esto sea señal entre vosotros» (Josué 4).
//
// Se apoya en el borde de abajo de la cabecera, a la derecha: lo escrito va a su izquierda.
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg';

import { CALLADO } from '@shared/components/dibujos/adornos';
import { useTema } from '@shared/theme/ProveedorTema';

/** Lo que pide de cabecera, sin contar la franja del sistema. */
export const ALTO_DE_PIEDRAS = 273;

const ANCHO = 220;
const ALTO = 216;
const ALTO_LOMA = 34;
const LOMA = 'M0 19 C60 4 120 0 175 1 C250 2 320 6 390 8 L390 34 L0 34 Z';

/** De arriba abajo, alternando el tono. */
const PILA = [
  { x: 98, y: 31, ancho: 41, alto: 22, base: 'claraLuz', luz: 'brillo' },
  { x: 81, y: 52.5, ancho: 67, alto: 28, base: 'honda', luz: 'hondaLuz' },
  { x: 74, y: 80, ancho: 93, alto: 33, base: 'clara', luz: 'claraLuz' },
  { x: 53, y: 112.5, ancho: 119, alto: 40, base: 'honda', luz: 'hondaLuz' },
  { x: 41, y: 151.5, ancho: 151, alto: 45.5, base: 'hondaLuz', luz: 'clara' },
] as const;

type Punto = readonly [number, number];

/** Más alta por la izquierda y asentada por abajo, como una piedra de río. En partes de 1. */
const CONTORNO: readonly Punto[][] = [
  [[0, 0.6]],
  [
    [0, 0.3],
    [0.14, 0.04],
    [0.48, 0],
  ],
  [
    [0.8, -0.02],
    [1, 0.38],
    [1, 0.66],
  ],
  [
    [1, 0.9],
    [0.76, 1],
    [0.5, 1],
  ],
  [
    [0.2, 1],
    [0, 0.86],
    [0, 0.6],
  ],
];
/** El lado que da a la luz: sigue el contorno por arriba y vuelve por dentro. */
const LUZ: readonly Punto[][] = [
  [[0, 0.6]],
  [
    [0, 0.3],
    [0.14, 0.04],
    [0.48, 0],
  ],
  [
    [0.624, -0.009],
    [0.744, 0.067],
    [0.832, 0.179],
  ],
  [
    [0.7, 0.52],
    [0.4, 0.78],
    [0.012, 0.72],
  ],
];
const BRILLO: readonly Punto[][] = [
  [[0.1, 0.42]],
  [
    [0.17, 0.22],
    [0.3, 0.1],
    [0.6, 0.1],
  ],
];

function trazar(
  tramos: readonly (readonly Punto[])[],
  { x, y, ancho, alto }: { x: number; y: number; ancho: number; alto: number },
): string {
  return tramos
    .map(
      (tramo, i) =>
        (i === 0 ? 'M' : 'C') +
        tramo
          .map(([a, b]) => `${(x + a * ancho).toFixed(1)} ${(y + b * alto).toFixed(1)}`)
          .join(' '),
    )
    .join(' ');
}

export function Piedras() {
  const { colores, escena, tono } = useTema();
  const { linea, punto, ola } = colores.tonos[tono];
  const { piedras } = escena;
  return (
    <View {...CALLADO} style={[StyleSheet.absoluteFill, styles.quieto]}>
      <Svg width={ANCHO} height={ALTO} style={styles.esquina}>
        <Circle cx={116.5} cy={111} r={106} fill="none" stroke={linea} strokeWidth={1} />
        <Circle cx={116.5} cy={111} r={94} fill={piedras.halo} />
        <Circle cx={195.5} cy={40.5} r={9} fill={punto} />
      </Svg>
      <Svg
        width="100%"
        height={ALTO_LOMA}
        viewBox={`0 0 390 ${ALTO_LOMA}`}
        preserveAspectRatio="none"
        style={styles.abajo}
      >
        <Path d={LOMA} fill={ola} />
      </Svg>
      <Svg width={ANCHO} height={ALTO} style={styles.esquina}>
        <Ellipse cx={122} cy={197} rx={86} ry={6.5} fill={piedras.sombra} />
        {PILA.map(({ base, luz, ...donde }) => (
          <G key={donde.y}>
            <Path d={trazar(CONTORNO, donde)} fill={piedras[base]} />
            <Path
              d={trazar(LUZ, donde)}
              fill={piedras[luz]}
              opacity={luz === 'brillo' ? 0.55 : 1}
            />
            <Path
              d={trazar(BRILLO, donde)}
              fill="none"
              stroke={luz === 'brillo' ? escena.sobre : piedras.brillo}
              strokeWidth={2.4}
              strokeLinecap="round"
            />
          </G>
        ))}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  quieto: { pointerEvents: 'none' },
  esquina: { position: 'absolute', right: 0, bottom: 0 },
  // Un punto por debajo: en algunas pantallas quedaría una raya entre la loma y el borde.
  abajo: { position: 'absolute', left: 0, right: 0, bottom: -0.5 },
});
