// Un dibujo del tiempo que hace por dentro. Ninguno es una cara ni una señal de alarma:
// la lluvia y la niebla también pasan.
import { memo } from 'react';
import Svg, { Circle, Path } from 'react-native-svg';

import { CALLADO } from '@shared/components/dibujos/adornos';

import type { EstadoPulso } from '../models/pulso';

export interface PropsDibujoDelAnimo {
  readonly estado: EstadoPulso;
  /** El de casi todo el dibujo, y el de lo que en él da luz. */
  readonly color: string;
  readonly luz: string;
  readonly lado?: number;
}

const NUBE = 'M10.6 22.4a6.6 6.6 0 0 1-.9-13.1 9.8 9.8 0 0 1 18.7.7 6.3 6.3 0 0 1 .4 12.4z';
const RAYOS = [0, 45, 90, 135, 180, 225, 270, 315];

export const DibujoDelAnimo = memo(function DibujoDelAnimo({
  estado,
  color,
  luz,
  lado = 38,
}: PropsDibujoDelAnimo) {
  const linea = {
    stroke: color,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    fill: 'none',
  } as const;
  return (
    <Svg {...CALLADO} width={lado} height={lado} viewBox="0 0 40 40">
      {estado === 'enPaz' ? (
        <>
          <Circle cx={20} cy={18} r={10} fill={luz} />
          <Path
            d="M2 21.4C2 19 3.6 18 5.8 18.3c6.6.9 9 4.3 17.2 3.5 5.6-.6 9.2-2.1 12.7-3.1 1.5-.4 2.3.3 2.3 1.9v7.9a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3z"
            fill={color}
          />
        </>
      ) : estado === 'agradecido' ? (
        <>
          <Circle cx={20} cy={20} r={9.2} fill={color} />
          {RAYOS.map((angulo) => (
            <Path
              key={angulo}
              d="M20 3.2v3.4"
              transform={`rotate(${angulo} 20 20)`}
              {...linea}
              strokeWidth={2.8}
            />
          ))}
        </>
      ) : estado === 'ansioso' ? (
        <>
          <Path d="M3 13.6h18.4a5 5 0 1 0-4.5-7.2" {...linea} strokeWidth={2.6} />
          <Path d="M1.4 20.8h31a5.4 5.4 0 1 1-4.7 8" {...linea} strokeWidth={2.6} />
          <Path d="M7.4 28h9.4a4.4 4.4 0 1 1-4 6.2" {...linea} strokeWidth={2.6} />
        </>
      ) : estado === 'triste' ? (
        <>
          <Path d={NUBE} fill={color} transform="translate(0 1)" />
          <Path d="M12.6 29.6l-2 5M21 29.6l-2 5M29.4 29.6l-2 5" {...linea} strokeWidth={2.6} />
        </>
      ) : estado === 'cansado' ? (
        <>
          <Path d="M20.4 6.6A13.4 13.4 0 1 0 29.6 30 14.2 14.2 0 0 1 20.4 6.6z" fill={color} />
          <Circle cx={29.4} cy={11} r={1.9} fill={luz} />
          <Circle cx={33.6} cy={20} r={1.6} fill={luz} />
        </>
      ) : estado === 'tentado' ? (
        <>
          <Path d={NUBE} fill={color} transform="translate(0 -1)" />
          <Path
            d="M23.4 17.6l-6.2 9.2h4.6l-2.2 8.4 7.4-10.6h-4.8z"
            fill={luz}
            stroke={luz}
            strokeWidth={1.4}
            strokeLinejoin="round"
          />
        </>
      ) : estado === 'confundido' ? (
        <>
          <Circle cx={20} cy={13.4} r={8.2} fill={luz} />
          <Path d="M5 17.2h26M9 24.2h27M5 31.2h25" {...linea} strokeWidth={2.9} />
        </>
      ) : estado === 'necesitoDireccion' ? (
        <>
          <Circle cx={20} cy={20} r={14.4} {...linea} strokeWidth={2.9} />
          <Path d="M26.4 13.6l-3.7 9.1-9.1 3.7 3.7-9.1z" fill={color} />
        </>
      ) : (
        <>
          <Circle cx={31.6} cy={9.4} r={4.6} fill={luz} />
          <Path d="M20.4 26.4l7.2-10.6" {...linea} strokeWidth={2.4} strokeDasharray="0.1 4.4" />
          <Path d="M.8 34.2C7.4 29.2 13.6 27.2 20 27.2s12.6 2 19.2 7z" fill={color} />
        </>
      )}
    </Svg>
  );
});
