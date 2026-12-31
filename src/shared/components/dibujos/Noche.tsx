// El cielo de «Momento de orar»: la luna en lo alto de su arco y dos lomas. Llena la
// pantalla, se apoya abajo y no se mueve: está para que no haya nada más que mirar.
import { LinearGradient } from 'expo-linear-gradient';
import { useId } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from 'react-native-svg';

import { CALLADO } from '@shared/components/dibujos/adornos';
import { useTema } from '@shared/theme/ProveedorTema';

const ANCHO = 390;
/** Desde abajo hasta donde llega la loma de atrás. */
export const ALTO_DE_LOMAS = 234;
/** De la loma de atrás a la luna. */
const ALTURA_DE_LA_LUNA = 118;
const HALO = 76;
const RADIO = 190;
/** Desde abajo hasta lo más alto de la luna: por encima solo hay cielo. */
export const ALTO_HASTA_LA_LUNA = ALTO_DE_LOMAS + ALTURA_DE_LA_LUNA + 34;

const LOMAS = [
  'M0 28 C28 16 70 0 112 2 C160 4 200 24 240 24 C290 24 340 2 390 0 L390 234 L0 234 Z',
  'M0 90 C40 80 95 62 146 64 C205 66 250 80 300 80 C335 80 365 74 390 72 L390 234 L0 234 Z',
];

/**
 * En partes del ancho y del alto. A la altura de lo que se lee van por los márgenes: una estrella
 * pegada a una palabra parece un punto o un acento.
 */
const ESTRELLAS = [
  { x: 0.38, y: 0.12, r: 1.6 },
  { x: 0.67, y: 0.118, r: 1.1 },
  { x: 0.77, y: 0.142, r: 1.5 },
  { x: 0.1, y: 0.148, r: 1.1 },
  { x: 0.04, y: 0.31, r: 1.4 },
  { x: 0.95, y: 0.282, r: 1.1 },
  { x: 0.96, y: 0.374, r: 1.7 },
  { x: 0.03, y: 0.402, r: 1.4 },
  { x: 0.02, y: 0.502, r: 1.7 },
  { x: 0.9, y: 0.54, r: 1.2 },
] as const;

/** `lunaCubierta`: lo que se lee llega hasta ella, y tiene que poder leerse. */
export function Noche({ lunaCubierta = false }: { readonly lunaCubierta?: boolean }) {
  const { escena } = useTema();
  const { width, height } = useWindowDimensions();
  // Sin los dos puntos que lleva: rompen la referencia dentro del dibujo.
  const id = useId().replace(/\W/g, '');
  const { colores, alturas } = escena.cielo.noche;
  const lienzo = RADIO * 2 + 4;
  return (
    <View {...CALLADO} style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}>
      <LinearGradient
        colors={colores}
        locations={alturas}
        style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: ALTO_DE_LOMAS - 60 }}
      />
      {ESTRELLAS.map(({ x, y, r }) => (
        <View
          key={x}
          style={{
            position: 'absolute',
            left: width * x,
            top: height * y,
            width: r * 2,
            height: r * 2,
            borderRadius: r,
            backgroundColor: escena.sobre,
            opacity: 0.8,
          }}
        />
      ))}
      <Svg
        width={lienzo}
        height={RADIO + HALO}
        style={{
          position: 'absolute',
          left: width / 2 - lienzo / 2,
          bottom: ALTO_DE_LOMAS + ALTURA_DE_LA_LUNA - RADIO,
          opacity: lunaCubierta ? 0.16 : 1,
        }}
      >
        <Defs>
          <RadialGradient id={`${id}halo`} cx="50%" cy="50%" r="50%">
            <Stop offset="0.2" stopColor={escena.sol} stopOpacity={0.36} />
            <Stop offset="0.6" stopColor={escena.sol} stopOpacity={0.12} />
            <Stop offset="1" stopColor={escena.sol} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle
          cx={lienzo / 2}
          cy={HALO + RADIO}
          r={RADIO}
          fill="none"
          stroke={escena.sobre}
          strokeOpacity={0.3}
          strokeWidth={1}
        />
        <Circle cx={lienzo / 2} cy={HALO} r={HALO} fill={`url(#${id}halo)`} />
        <Path
          d="M6 -28 A28 28 0 1 0 26.5 14 A24 24 0 0 1 6 -28 Z"
          transform={`translate(${lienzo / 2} ${HALO})`}
          fill={escena.luna}
        />
      </Svg>
      <Svg
        // De lado a lado lo mide el sistema: con una cifra, a algunos Android les falta un píxel.
        width="100%"
        height={ALTO_DE_LOMAS}
        viewBox={`0 0 ${ANCHO} ${ALTO_DE_LOMAS}`}
        preserveAspectRatio="none"
        style={styles.abajo}
      >
        {LOMAS.map((d, i) => (
          <Path key={d.slice(0, 6)} d={d} fill={escena.lomasDeNoche[i] ?? escena.lomasDeNoche[1]} />
        ))}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({ abajo: { position: 'absolute', left: 0, right: 0, bottom: 0 } });
