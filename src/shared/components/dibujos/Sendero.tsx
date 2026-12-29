// Las lomas de los planes, con el camino que sube hasta donde sale el sol.
//
// Se apoya abajo, y lo de arriba es cielo. A lo ancho se estira: las lomas y el camino van
// de lado a lado, y los árboles y el sol se recolocan sin deformarse.
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { CALLADO } from '@shared/components/dibujos/adornos';
import { useTema } from '@shared/theme/ProveedorTema';

/** Lo que pide de cabecera, sin contar la franja del sistema. */
export const ALTO_DE_SENDERO = 309;

const ANCHO = 390;
/** El lienzo, desde lo más alto del sol hasta el borde de abajo. */
const ALTO = 246;
/** Desde dónde empiezan las lomas en él. */
const LOMAS = 31;

const PRADERAS = [
  'M0 49.6 C6 48 23.9 42.3 36 40 C48.1 37.7 53.3 36.7 72.6 36 C91.9 35.3 130.3 37 152 36 C173.7 35 186 32.9 203 29.7 C220 26.5 235.8 21.4 254 17 C272.2 12.6 296.2 6.2 312 3.5 C327.8 0.8 335.6 0.3 348.6 0.6 C361.6 0.8 383.1 4.3 390 5 L390 215 L0 215 Z',
  'M0 89.6 C9.1 86.3 36.3 73.9 54.5 69.6 C72.7 65.3 90.2 65.1 109 64 C127.8 62.9 151.3 63.6 167 63 C182.7 62.4 185.5 61.8 203 60.5 C220.5 59.2 251.3 56.8 272 55 C292.7 53.2 311.8 51.2 327 50 C342.2 48.8 352.5 49.1 363 48 C373.5 46.9 385.5 44.2 390 43.5 L390 215 L0 215 Z',
  'M0 128.4 C9.1 126.2 36.3 118.2 54.5 115 C72.7 111.8 87.8 111 109 109.5 C130.2 108 162.2 107.3 181.5 106 C200.8 104.7 209.2 103.7 225 101.5 C240.8 99.3 257.8 95 276 93 C294.2 91 315 90.9 334 89.6 C353 88.3 380.7 85.8 390 85 L390 215 L0 215 Z',
] as const;

type Punto = readonly [number, number];

/** Dónde se para el camino, desde el borde de abajo. De cerca a lejos. */
export const PARADAS: readonly { readonly x: number; readonly y: number; readonly lado: number }[] =
  [
    { x: 46, y: 60, lado: 33 },
    { x: 128, y: 46, lado: 32 },
    { x: 216, y: 60, lado: 29 },
    { x: 262, y: 104, lado: 27 },
    { x: 204, y: 136, lado: 25 },
    { x: 236, y: 176, lado: 24 },
    { x: 318, y: 190, lado: 23 },
  ];
const RECORRIDO: readonly Punto[] = [
  [-8, 70],
  ...PARADAS.map(({ x, y }): Punto => [x, y]),
  [363, 211],
];

/** Una curva suave que pasa por todos los puntos. */
function curva(puntos: readonly Punto[]): string {
  return puntos
    .map(([x, y], i) => {
      const [ax, ay] = puntos[i - 1] ?? [x, y];
      if (i === 0) return `M${x} ${y}`;
      const [bx, by] = puntos[i - 2] ?? [ax, ay];
      const [cx, cy] = puntos[i + 1] ?? [x, y];
      const mandos = [
        [ax + (x - bx) / 6, ay + (y - by) / 6],
        [x - (cx - ax) / 6, y - (cy - ay) / 6],
      ].map((mando) => mando.map((n) => n.toFixed(1)).join(' '));
      return `C${mandos.join(' ')} ${x} ${y}`;
    })
    .join(' ');
}

const ARBOLES = [
  { x: 32, pie: 109, ancho: 20, alto: 36, tono: 0 },
  { x: 342, pie: 60, ancho: 24, alto: 44, tono: 0 },
  { x: 365, pie: 50, ancho: 17, alto: 32, tono: 1 },
] as const;

export function Sendero({ ancho }: { readonly ancho: number }) {
  const { escena } = useTema();
  const { top } = useSafeAreaInsets();
  const { cielo, praderas, arboles } = escena.sendero;
  const en = (x: number) => (x * ancho) / ANCHO;
  const y = (desdeAbajo: number) => ALTO - desdeAbajo;
  return (
    <View
      {...CALLADO}
      style={[StyleSheet.absoluteFill, styles.quieto, { backgroundColor: cielo.colores[0] }]}
    >
      <LinearGradient
        colors={cielo.colores}
        locations={cielo.alturas}
        // Detrás de la hora del teléfono el color no cambia: esa franja se queda quieta.
        style={[StyleSheet.absoluteFill, { top, bottom: ALTO - LOMAS - 60 }]}
      />
      <Svg width={ancho} height={ALTO} style={styles.abajo}>
        <Circle cx={en(352)} cy={18.5} r={18.2} fill={escena.sol} />
      </Svg>
      <Svg
        // De lado a lado lo mide el sistema: con una cifra, a algunos Android les falta un píxel.
        width="100%"
        height={ALTO - LOMAS}
        viewBox={`0 0 ${ANCHO} ${ALTO - LOMAS}`}
        preserveAspectRatio="none"
        style={styles.abajo}
      >
        {PRADERAS.map((d, i) => (
          <Path key={d.slice(0, 8)} d={d} fill={praderas[i] ?? praderas[2]} />
        ))}
      </Svg>
      <Svg width={ancho} height={ALTO} style={styles.abajo}>
        <Path
          d={curva(RECORRIDO.map(([x, alto]): Punto => [en(x), y(alto)]))}
          fill="none"
          stroke={escena.camino.dia}
          strokeWidth={13}
          strokeLinecap="round"
        />
        {ARBOLES.map(({ x, pie, ancho: a, alto, tono }) => {
          const base = y(pie);
          const cx = en(x);
          const alta = base - alto;
          return [
            <Rect
              key={`${x}t`}
              x={cx - 1.5}
              y={base - 2}
              width={3}
              height={12}
              fill={escena.arboles.tronco}
            />,
            <Path
              key={x}
              d={
                `M${cx - a / 2} ${base} C${cx - a / 2} ${base - alto * 0.5} ` +
                `${cx - a * 0.28} ${alta} ${cx} ${alta} ` +
                `C${cx + a * 0.28} ${alta} ${cx + a / 2} ${base - alto * 0.5} ${cx + a / 2} ${base} Z`
              }
              fill={arboles[tono]}
            />,
          ];
        })}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  quieto: { pointerEvents: 'none' },
  // Un punto por debajo: en algunas pantallas quedaría una raya entre la loma y el borde.
  abajo: { position: 'absolute', left: 0, bottom: -0.5 },
});
