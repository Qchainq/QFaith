// El paisaje de una tarjeta: el sol en su arco y dos lomas. Llena la caja donde se ponga.
//
// Va pegado a la derecha y abajo, y a su izquierda solo hay cielo hondo: es donde se escribe.
import { LinearGradient } from 'expo-linear-gradient';
import { useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import { CALLADO } from '@shared/components/dibujos/adornos';
import { useTema } from '@shared/theme/ProveedorTema';

/** El lienzo: lo que mide la tarjeta en un teléfono corriente. */
export const ANCHO_DE_AMANECER = 350;
export const ALTO_DE_AMANECER = 128;
/** Lo que sigue por encima, para una tarjeta que ha crecido: el resplandor no se corta. */
const POR_ENCIMA = 72;

const SOL = { x: 256.5, y: 58 };
/** Hasta aquí se escribe. Más allá, sobre el resplandor de día, el blanco no llega a 4,5. */
export const HASTA_EL_SOL = 192;
const HALO = 77;
const ARCO = { x: 313, y: 118, r: 82.5 };

const LOMAS = [
  'M190 118 C205 112 224 105.5 250 102.6 C283 99 300 104 317 105.3 C330 106 342 102.5 350 99.6 L350 128 L190 128 Z',
  'M126 128 C150 121 174 116.6 199 115 C232 112.8 254 114 281 116.7 C305 119 332 117.5 350 111 L350 128 Z',
];

/**
 * De noche. Lejos de la luna, y más allá de `HASTA_EL_SOL`: pegada al final del título, una
 * parece su punto.
 */
const ESTRELLAS = [
  { x: 204, y: 14, r: 1.1 },
  { x: 224, y: 74, r: 1 },
  { x: 296, y: 24, r: 1.3 },
  { x: 328, y: 58, r: 1.1 },
  { x: 262, y: 12, r: 0.9 },
] as const;

export interface PropsAmanecer {
  readonly deNoche: boolean;
  /** Lo escrito ocupa todo el ancho: se quedan el cielo hondo y las lomas. */
  readonly cubierto?: boolean;
  /** En una tarjeta más estrecha que el lienzo, cuánto se encoge. */
  readonly escala?: number;
}

export function Amanecer({ deNoche, cubierto = false, escala = 1 }: PropsAmanecer) {
  const { escena } = useTema();
  // Sin los dos puntos que lleva: rompen la referencia dentro del dibujo.
  const id = useId().replace(/\W/g, '');
  const momento = deNoche ? 'noche' : 'dia';
  const { colores, alturas, lomas } = escena.tarjeta[momento];
  return (
    <View {...CALLADO} style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}>
      <LinearGradient
        // Con lo escrito por todas partes, solo la mitad en la que se lee.
        {...(cubierto
          ? { colors: [colores[0], colores[1]] }
          : { colors: colores, locations: alturas })}
        // En diagonal, de la esquina donde se lee a la del día.
        start={{ x: 0.16, y: -0.43 }}
        end={{ x: 0.84, y: 1.43 }}
        style={StyleSheet.absoluteFill}
      />
      <Svg
        width={ANCHO_DE_AMANECER * escala}
        height={(ALTO_DE_AMANECER + POR_ENCIMA) * escala}
        viewBox={`0 ${-POR_ENCIMA} ${ANCHO_DE_AMANECER} ${ALTO_DE_AMANECER + POR_ENCIMA}`}
        style={styles.enLaEsquina}
      >
        <Defs>
          <RadialGradient id={`${id}halo`} cx="50%" cy="50%" r="50%">
            <Stop offset="0.16" stopColor={escena.sol} stopOpacity={deNoche ? 0.34 : 0.7} />
            <Stop offset="0.55" stopColor={escena.sol} stopOpacity={deNoche ? 0.12 : 0.4} />
            <Stop offset="1" stopColor={escena.sol} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        {cubierto ? null : (
          <>
            <Rect
              x={SOL.x - HALO}
              y={SOL.y - HALO}
              width={HALO * 2}
              height={HALO * 2}
              fill={`url(#${id}halo)`}
            />
            {deNoche
              ? ESTRELLAS.map(({ x, y, r }) => (
                  <Circle key={x} cx={x} cy={y} r={r} fill={escena.luna} fillOpacity={0.8} />
                ))
              : null}
            <Circle
              cx={ARCO.x}
              cy={ARCO.y}
              r={ARCO.r}
              fill="none"
              stroke={escena.sobre}
              strokeOpacity={deNoche ? 0.26 : 0.5}
              strokeWidth={1.1}
            />
            {deNoche ? (
              <Path
                d="M4 -15 A15.5 15.5 0 1 0 15 7.5 A13 13 0 0 1 4 -15 Z"
                transform={`translate(${SOL.x} ${SOL.y})`}
                fill={escena.luna}
              />
            ) : (
              <Circle cx={SOL.x} cy={SOL.y} r={16} fill={escena.sol} />
            )}
          </>
        )}
        {LOMAS.map((d, i) => (
          <Path key={d.slice(0, 5)} d={d} fill={lomas[i] ?? lomas[0]} />
        ))}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  // Medio punto fuera: en algunas pantallas quedaría una raya entre las lomas y el borde.
  enLaEsquina: { position: 'absolute', right: -0.5, bottom: -0.5 },
});
