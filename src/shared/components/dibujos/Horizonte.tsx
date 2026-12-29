// El paisaje de Inicio: el cielo que hay a esta hora, y tres montes. Llena la caja donde se
// ponga; los montes se apoyan abajo, y el sol o la luna salen por la derecha.
import { LinearGradient } from 'expo-linear-gradient';
import { useId } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from 'react-native-svg';

import { CALLADO } from '@shared/components/dibujos/adornos';
import { useTema } from '@shared/theme/ProveedorTema';

/** El lienzo de los montes. */
const ANCHO = 390;
export const ALTO_DE_MONTES = 164;

const MONTES = [
  'M0 26 C6.5 23.5 26 13.8 39 11 C52 8.2 65 8.2 78 9 C91 9.8 104 13.2 117 16 C130 18.8 143 24.6 156 25.5 C169 26.4 182 23.9 195 21.5 C208 19.1 221 13.6 234 11 C247 8.4 260 5.9 273 6 C286 6.1 299 10.5 312 11.5 C325 12.5 338 13.6 351 12 C364 10.4 383.5 3.7 390 2 L390 164 L0 164 Z',
  'M0 50 C6.5 48 26 40.7 39 38 C52 35.3 65 34.3 78 34 C91 33.7 104 34.7 117 36 C130 37.3 143 39.8 156 42 C169 44.2 182 48.2 195 49.5 C208 50.8 221 50.3 234 49.5 C247 48.7 260 46.2 273 44.5 C286 42.8 299 40.4 312 39 C325 37.6 338 35.8 351 36 C364 36.2 383.5 39.3 390 40 L390 164 L0 164 Z',
  'M0 76 C6.5 74.2 26 67.5 39 65 C52 62.5 65 61.5 78 61 C91 60.5 104 61 117 62 C130 63 143 65.3 156 67 C169 68.7 182 70.8 195 72 C208 73.2 221 74 234 74 C247 74 260 73 273 72 C286 71 299 69.2 312 68 C325 66.8 338 65.3 351 65 C364 64.7 383.5 65.8 390 66 L390 164 L0 164 Z',
];

export type HoraDelCielo = 'amanecer' | 'manana' | 'mediodia' | 'atardecer' | 'anochecer' | 'noche';

const SOL = 25;
const HALO = 76;

/** A qué altura va, contada desde donde empiezan los montes. */
const ALTURA: Readonly<Record<HoraDelCielo, number>> = {
  amanecer: 2,
  manana: 22,
  mediodia: 36,
  atardecer: 0,
  anochecer: 30,
  noche: 40,
};

const deNoche = (hora: HoraDelCielo): boolean => hora === 'anochecer' || hora === 'noche';

/** Pocas y quietas. En partes del ancho y puntos desde los montes: lejos de lo escrito. */
const ESTRELLAS = [
  { x: 0.9, y: 74, r: 1.3 },
  { x: 0.7, y: 58, r: 1.1 },
  { x: 0.52, y: 34, r: 1.4 },
  { x: 0.33, y: 22, r: 1 },
  { x: 0.95, y: 30, r: 1 },
  { x: 0.13, y: 40, r: 1.2 },
] as const;

export interface PropsHorizonte {
  readonly hora: HoraDelCielo;
  /** Hasta dónde el cielo es de un solo color: el de la franja de la hora del teléfono. */
  readonly desde: number;
  /** Con poco alto, los montes ocupan menos. */
  readonly montes?: number;
}

export function Horizonte({ hora, desde, montes = ALTO_DE_MONTES }: PropsHorizonte) {
  const { escena } = useTema();
  const { width } = useWindowDimensions();
  // Sin los dos puntos que lleva: rompen la referencia dentro del dibujo.
  const id = useId().replace(/\W/g, '');
  const noche = deNoche(hora);
  const colores = escena.montes[noche ? 'noche' : 'dia'];
  const cielo = escena.cielo[hora];
  const abajo = montes + ALTURA[hora];

  return (
    <View {...CALLADO} style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: cielo.colores[0] }]} />
      <LinearGradient
        colors={cielo.colores}
        locations={cielo.alturas}
        style={{ position: 'absolute', left: 0, right: 0, top: desde, bottom: montes - 28 }}
      />
      {noche
        ? ESTRELLAS.map(({ x, y, r }) => (
            <View
              key={x}
              style={{
                position: 'absolute',
                left: width * x,
                bottom: montes + y,
                width: r * 2,
                height: r * 2,
                borderRadius: r,
                backgroundColor: escena.luna,
                opacity: 0.8,
              }}
            />
          ))
        : null}
      <Svg
        width={HALO * 2}
        height={HALO * 2}
        style={{ position: 'absolute', left: width * 0.815 - HALO, bottom: abajo - HALO }}
      >
        <Defs>
          <RadialGradient id={`${id}halo`} cx="50%" cy="50%" r="50%">
            <Stop offset="0.28" stopColor={escena.sol} stopOpacity={noche ? 0.24 : 0.55} />
            <Stop offset="0.62" stopColor={escena.sol} stopOpacity={noche ? 0.08 : 0.2} />
            <Stop offset="1" stopColor={escena.sol} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={HALO} cy={HALO} r={HALO} fill={`url(#${id}halo)`} />
        {noche ? (
          <Path
            d="M4 -17 A18 18 0 1 0 17 8 A15 15 0 0 1 4 -17 Z"
            transform={`translate(${HALO} ${HALO})`}
            fill={escena.luna}
          />
        ) : (
          <Circle cx={HALO} cy={HALO} r={SOL} fill={escena.sol} />
        )}
      </Svg>
      <Svg
        // De lado a lado lo mide el sistema: con una cifra, a algunos Android les falta un píxel.
        width="100%"
        height={montes}
        viewBox={`0 0 ${ANCHO} ${ALTO_DE_MONTES}`}
        preserveAspectRatio="none"
        style={styles.abajo}
      >
        {MONTES.map((d, i) => (
          <Path key={d.slice(0, 8)} d={d} fill={colores[i === 2 ? 3 : i] ?? colores[3]} />
        ))}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  abajo: { position: 'absolute', left: 0, right: 0, bottom: 0 },
});
