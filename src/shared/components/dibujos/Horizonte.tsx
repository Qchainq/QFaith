// El paisaje de Inicio, en dos piezas: el cielo que hay a esta hora, y las cumbres que se
// apoyan en lo alto de la ladera. La ladera la pone quien escribe encima, y crece con lo
// que lleve: por eso no es un solo dibujo.
import { LinearGradient } from 'expo-linear-gradient';
import { useId } from 'react';
import { StyleSheet, useWindowDimensions, View, type ViewStyle } from 'react-native';
import Svg, { Circle, Defs, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import { CALLADO } from '@shared/components/dibujos/adornos';
import { useTema } from '@shared/theme/ProveedorTema';

export type HoraDelCielo = 'amanecer' | 'manana' | 'mediodia' | 'atardecer' | 'anochecer' | 'noche';

export const deNoche = (hora: HoraDelCielo): boolean => hora === 'anochecer' || hora === 'noche';

/** Pocas y quietas. En partes del ancho, y puntos desde donde acaba el cielo: donde no se escribe. */
const ESTRELLAS = [
  { x: 0.6, y: 200, r: 1.2 },
  { x: 0.655, y: 164, r: 0.9 },
  { x: 0.965, y: 130, r: 1.3 },
  { x: 0.69, y: 103, r: 1.1 },
  { x: 0.36, y: 87, r: 1.2 },
] as const;

export interface PropsCielo {
  readonly hora: HoraDelCielo;
  /**
   * Lo que tarda en aclararse, contado desde el horizonte. Es fijo: con más alto, porque lo
   * escrito ocupe más, lo que crece es lo oscuro, y se sigue leyendo.
   */
  readonly alto: number;
  /** A cuánto del borde de abajo está el horizonte: por debajo solo asoman los montes. */
  readonly horizonte: number;
}

/** Llena la caja donde se ponga. */
export function Cielo({ hora, alto, horizonte }: PropsCielo) {
  const { escena } = useTema();
  const { width } = useWindowDimensions();
  const { colores, alturas } = escena.cielo[hora];
  const banda = { position: 'absolute', left: 0, right: 0 } as const;
  return (
    <View
      {...CALLADO}
      style={[StyleSheet.absoluteFill, { overflow: 'hidden', backgroundColor: colores[0] }]}
    >
      <View
        style={[
          banda,
          { bottom: 0, height: horizonte + 1, backgroundColor: colores[colores.length - 1] },
        ]}
      />
      <LinearGradient
        colors={colores}
        locations={alturas}
        style={[banda, { bottom: horizonte, height: alto }]}
      />
      {deNoche(hora)
        ? ESTRELLAS.map(({ x, y, r }) => (
            <View
              key={x}
              style={{
                position: 'absolute',
                left: width * x,
                bottom: y,
                width: r * 2,
                height: r * 2,
                borderRadius: r,
                backgroundColor: escena.luna,
                opacity: 0.8,
              }}
            />
          ))
        : null}
    </View>
  );
}

/** Los mares de la luna, en partes de su radio. */
const MARES = [
  { x: -0.42, y: -0.3, r: 0.2 },
  { x: 0.38, y: -0.45, r: 0.13 },
  { x: 0.3, y: 0.36, r: 0.24 },
  { x: -0.36, y: 0.5, r: 0.12 },
] as const;
/** Lo que alcanza su resplandor, en radios. */
const HALO = 3;

/**
 * El sol, o de noche la luna llena, con su resplandor. Ocupa solo lo que mide el astro: el
 * resplandor se sale.
 */
export function Astro({
  hora,
  radio,
  style,
}: {
  readonly hora: HoraDelCielo;
  readonly radio: number;
  readonly style?: ViewStyle;
}) {
  const { escena } = useTema();
  // Sin los dos puntos que lleva: rompen la referencia dentro del dibujo.
  const id = `${useId().replace(/\W/g, '')}halo`;
  const noche = deNoche(hora);
  const medio = radio * HALO;
  return (
    <View {...CALLADO} style={[{ width: radio * 2, height: radio * 2 }, style]}>
      <Svg
        width={medio * 2}
        height={medio * 2}
        style={{ position: 'absolute', left: radio - medio, top: radio - medio }}
      >
        <Defs>
          <RadialGradient id={id} cx="50%" cy="50%" r="50%">
            <Stop offset="0.28" stopColor={escena.sol} stopOpacity={noche ? 0.3 : 0.55} />
            <Stop offset="0.62" stopColor={escena.sol} stopOpacity={noche ? 0.1 : 0.18} />
            <Stop offset="1" stopColor={escena.sol} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={medio} cy={medio} r={medio} fill={`url(#${id})`} />
        <Circle cx={medio} cy={medio} r={radio} fill={noche ? escena.lunaLlena.luz : escena.sol} />
        {noche
          ? MARES.map(({ x, y, r }) => (
              <Circle
                key={x}
                cx={medio + x * radio}
                cy={medio + y * radio}
                r={r * radio}
                fill={escena.lunaLlena.mares}
              />
            ))
          : null}
      </Svg>
    </View>
  );
}

/** El lienzo de las cumbres. */
const ANCHO = 390;
export const ALTO_DE_CUMBRES = 92;

/** De lejos a cerca. A la derecha se abren: por ahí va el sol. */
const CUMBRES = [
  'M0 14 C22 5 46 0 72 2 C104 4 128 18 160 27 C192 36 224 35 256 39 C288 43 312 47 338 45 C358 43 376 37 390 34 L390 93 L0 93 Z',
  'M0 47 C26 40 52 37 82 39 C122 42 152 54 192 58 C232 62 262 56 296 54 C330 52 362 56 390 61 L390 93 L0 93 Z',
  'M0 78 C30 71 66 67 104 68 C152 69 190 79 236 82 C284 85 336 80 390 72 L390 93 L0 93 Z',
] as const;

/** Bajos: por encima de sus copas pasan los días de la semana. */
const ARBOLES = [
  { x: 252, pie: 69, ancho: 13, alto: 25, tono: 0 },
  { x: 239, pie: 71, ancho: 10, alto: 18, tono: 1 },
] as const;

/** Lo que va encima de la ladera: se pone dentro de ella, y sube desde su borde. */
export function Cumbres({
  hora,
  alto = ALTO_DE_CUMBRES,
}: {
  readonly hora: HoraDelCielo;
  /** Con poco sitio son más bajas, y sin árboles: no quedaría aire a su alrededor. */
  readonly alto?: number;
}) {
  const { escena } = useTema();
  const { width } = useWindowDimensions();
  const momento = deNoche(hora) ? 'noche' : 'dia';
  const colores = escena.montes[momento];
  const sube = { position: 'absolute', left: 0, right: 0, top: -alto } as const;
  const y = (valor: number) => (valor * alto) / ALTO_DE_CUMBRES;
  return (
    <View {...CALLADO} style={[sube, { height: alto + 1, pointerEvents: 'none' }]}>
      <Svg
        // De lado a lado lo mide el sistema: con una cifra, a algunos Android les falta un píxel.
        width="100%"
        height={alto + 1}
        viewBox={`0 0 ${ANCHO} ${ALTO_DE_CUMBRES + 1}`}
        preserveAspectRatio="none"
      >
        <Path d={CUMBRES[0]} fill={colores[0]} />
        <Path d={CUMBRES[1]} fill={colores[1]} />
      </Svg>
      <Svg width={width} height={alto + 1} style={StyleSheet.absoluteFill}>
        {(alto < ALTO_DE_CUMBRES ? [] : ARBOLES).map(({ x, pie, ancho, alto: a, tono }) => {
          const cx = (x * width) / ANCHO;
          const base = y(pie);
          return [
            <Rect
              key={`${x}t`}
              x={cx - 1}
              y={base - 2}
              width={2}
              height={9}
              fill={escena.arboles.tronco}
            />,
            <Path
              key={x}
              d={
                `M${cx - ancho / 2} ${base} C${cx - ancho / 2} ${base - a * 0.5} ` +
                `${cx - ancho * 0.28} ${base - a} ${cx} ${base - a} ` +
                `C${cx + ancho * 0.28} ${base - a} ${cx + ancho / 2} ${base - a * 0.5} ${cx + ancho / 2} ${base} Z`
              }
              fill={escena.arboles[momento][tono]}
            />,
          ];
        })}
      </Svg>
      <Svg
        width="100%"
        height={alto + 1}
        viewBox={`0 0 ${ANCHO} ${ALTO_DE_CUMBRES + 1}`}
        preserveAspectRatio="none"
        style={StyleSheet.absoluteFill}
      >
        <Path d={CUMBRES[2]} fill={colores[3]} />
      </Svg>
    </View>
  );
}
