// Dos hojas con lo mismo escrito de dos maneras, dentro del arco del sol.
import { View } from 'react-native';
import Svg, { Circle, G, Line, Rect } from 'react-native-svg';

import { CALLADO } from '@shared/components/dibujos/adornos';
import { useTema } from '@shared/theme/ProveedorTema';

const ANCHO = 176;
const ALTO = 150;

const HOJA = { ancho: 76, alto: 96 } as const;
/** Desde el centro de la hoja: a qué altura va cada renglón y cuánto mide. */
const RENGLONES = [
  [-24, 34],
  [-9, 48],
  [6, 44],
  [21, 26],
] as const;

export function DosHojas() {
  const { colores } = useTema();
  const { cabecera, sobre } = colores.tonos.azul;
  const claro = colores.tintes.azul.color;

  const hoja = (x: number, y: number, giro: number, fondo: string, raya: string) => (
    <G transform={`translate(${x} ${y}) rotate(${giro})`}>
      <Rect
        x={-HOJA.ancho / 2}
        y={-HOJA.alto / 2}
        width={HOJA.ancho}
        height={HOJA.alto}
        rx={9}
        fill={fondo}
        stroke={fondo === cabecera ? cabecera : claro}
        strokeWidth={2}
      />
      {RENGLONES.map(([alto, largo]) => (
        <Line
          key={alto}
          x1={-24}
          y1={alto}
          x2={-24 + largo}
          y2={alto}
          stroke={raya}
          strokeWidth={4.5}
          strokeLinecap="round"
        />
      ))}
    </G>
  );

  return (
    <View {...CALLADO} style={{ alignSelf: 'center', width: ANCHO, height: ALTO }}>
      <Svg width={ANCHO} height={ALTO}>
        <Circle cx={90} cy={80} r={66} fill="none" stroke={colores.campoBorde} opacity={0.6} />
        <Circle cx={101} cy={14.5} r={9.5} fill={colores.doradoVivo} />
        {hoja(53, 82, -6, cabecera, sobre)}
        {hoja(125, 87, 7, colores.fondoElevado, claro)}
      </Svg>
    </View>
  );
}
