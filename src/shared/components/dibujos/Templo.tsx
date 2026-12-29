// Una iglesia pequeña sobre su loma, con el sol pasando por encima.
//
// Se apoya en el borde de abajo de la cabecera, a la derecha: lo escrito va a su izquierda.
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Ellipse, Path } from 'react-native-svg';

import { CALLADO } from '@shared/components/dibujos/adornos';
import { useTema } from '@shared/theme/ProveedorTema';

/** Lo que pide de cabecera, sin contar la franja del sistema. */
export const ALTO_DE_TEMPLO = 204;

const ANCHO = 195;
const ALTO = 150;
const ALTO_LOMA = 34;
const LOMA = 'M46 34 C90 27 130 28 187 27 C230 12 270 1 322 0.5 C350 0.3 372 2 390 4 L390 34 Z';

export interface PropsTemplo {
  /** Lo que se levanta del borde, si algo se va a montar encima. */
  readonly alza?: number;
}

export function Templo({ alza = 0 }: PropsTemplo) {
  const { colores, escena, tono } = useTema();
  const { linea, punto, ola } = colores.tonos[tono];
  const { pared, sombra, techo, copa, copaSombra, ventana } = escena.iglesia;
  return (
    <View {...CALLADO} style={[StyleSheet.absoluteFill, styles.quieto]}>
      <Svg width={ANCHO} height={ALTO} style={[styles.esquina, { bottom: alza }]}>
        <Circle cx={133.9} cy={122.7} r={103.3} fill="none" stroke={linea} strokeWidth={1} />
        <Circle cx={44.5} cy={71.8} r={9} fill={punto} />
      </Svg>
      <Svg
        width="100%"
        height={ALTO_LOMA}
        viewBox={`0 0 390 ${ALTO_LOMA}`}
        preserveAspectRatio="none"
        // Medio punto por debajo: en algunas pantallas quedaría una raya.
        style={[styles.abajo, { bottom: alza - 0.5 }]}
      >
        <Path d={LOMA} fill={ola} />
      </Svg>
      {alza === 0 ? null : <View style={[styles.abajo, { height: alza, backgroundColor: ola }]} />}
      <Svg width={ANCHO} height={ALTO} style={[styles.esquina, { bottom: alza }]}>
        <Path d="M76.5 116 V132.5" stroke={techo} strokeWidth={4} />
        <Ellipse cx={76.5} cy={104.2} rx={15} ry={17} fill={copa} />
        <Path d="M79 87.4 A15 17 0 0 1 79 121 A30 30 0 0 0 79 87.4 Z" fill={copaSombra} />
        <Path d="M102.3 132.2 V88 L130.7 66 L159 88 V132.2 Z" fill={pared} />
        <Path d="M144.8 132.2 V77 L159 88 V132.2 Z" fill={sombra} />
        <Path d="M122.6 132.2 V112 A8.2 8.2 0 0 1 139 112 V132.2 Z" fill={techo} />
        <Circle cx={130.7} cy={90.4} r={5} fill={ventana} />
        <Path d="M99.5 88.5 L130.7 64 L162 88.5" fill="none" stroke={techo} strokeWidth={7} />
        <Path d="M130.7 36 V61 M123.3 44.6 H138.1" stroke={pared} strokeWidth={3} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  quieto: { pointerEvents: 'none' },
  esquina: { position: 'absolute', right: 0 },
  abajo: { position: 'absolute', left: 0, right: 0, bottom: 0 },
});
