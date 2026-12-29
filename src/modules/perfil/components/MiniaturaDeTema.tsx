// Cómo se ve la aplicación con cada tema, en pequeño. «Del sistema» enseña los dos: es el
// que cambia solo.
import { useId } from 'react';
import Svg, { Circle, ClipPath, Defs, G, Path, Rect } from 'react-native-svg';

import { coloresClaro, coloresOscuro, escena } from '@shared/theme/tokens';

import type { Tema } from '../models/perfil';

export const MINIATURA = { ancho: 76, alto: 106, radio: 14 } as const;
const { ancho: ANCHO, alto: ALTO, radio: RADIO } = MINIATURA;

function Pantallita({ oscura }: { readonly oscura: boolean }) {
  const colores = oscura ? coloresOscuro : coloresClaro;
  const { cabecera, punto } = colores.tonos.marino;
  const [, lejos, , cerca] = escena.montes[oscura ? 'noche' : 'dia'];
  const cielo = escena.cielo[oscura ? 'anochecer' : 'manana'].colores;
  return (
    <>
      <Rect width={ANCHO} height={ALTO} fill={colores.fondo} />
      <Rect width={ANCHO} height={20} fill={cabecera} />
      <Rect y={18} width={ANCHO} height={18} fill={cielo[1]} />
      <Rect y={26} width={ANCHO} height={10} fill={cielo[2]} />
      <Circle cx={56} cy={27} r={5.5} fill={punto} />
      <Path d={`M0 31 Q22 25 44 30 T${ANCHO} 27 V44 H0 Z`} fill={lejos} />
      <Path d={`M0 36 Q26 30 48 34 T${ANCHO} 33 V44 H0 Z`} fill={cerca} />
      <Rect x={7} y={40} width={62} height={24} rx={6} fill={colores.fondoElevado} />
      <Rect x={13} y={46} width={42} height={3.5} rx={1.75} fill={colores.textoSecundario} />
      <Rect x={13} y={54} width={30} height={3.5} rx={1.75} fill={colores.textoSecundario} />
      <Rect x={7} y={70} width={29} height={12} rx={6} fill={colores.interruptor.puesto} />
      <Rect x={40} y={70} width={29} height={12} rx={6} fill={colores.fondoElevado} />
      <Rect x={7} y={88} width={62} height={12} rx={6} fill={colores.fondoElevado} />
      <Circle cx={ANCHO / 2} cy={94} r={3.75} fill={colores.acento} />
    </>
  );
}

export function MiniaturaDeTema({ tema }: { readonly tema: Tema }) {
  // Cada dibujo recorta con lo suyo: en la web los nombres son de toda la página.
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <Svg width={ANCHO} height={ALTO} viewBox={`0 0 ${ANCHO} ${ALTO}`}>
      <Defs>
        <ClipPath id={`borde${id}`}>
          <Rect width={ANCHO} height={ALTO} rx={RADIO} />
        </ClipPath>
        <ClipPath id={`mitad${id}`}>
          <Path d={`M${ANCHO} 0 V${ALTO} H0 Z`} />
        </ClipPath>
      </Defs>
      <G clipPath={`url(#borde${id})`}>
        <Pantallita oscura={tema === 'dark'} />
        {tema === 'system' ? (
          <G clipPath={`url(#mitad${id})`}>
            <Pantallita oscura />
          </G>
        ) : null}
      </G>
    </Svg>
  );
}
