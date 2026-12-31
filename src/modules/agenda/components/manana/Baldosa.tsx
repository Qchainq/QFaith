// Las dos puertas grandes de «Organizar mi tiempo»: la semana y el día que viene.
//
// Cada una enseña un poco de lo que hay dentro. Una lista de nombres dice qué se puede hacer; ver
// los días de la semana, y a qué hora empieza mañana, da ganas de hacerlo.
import type { ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { CALLADO } from '@shared/components/dibujos/adornos';
import { Pulsable } from '@shared/components/Pulsable';
import { Texto } from '@shared/components/Texto';
import { ProveedorTono, SobreLaCabecera, useTema } from '@shared/theme/ProveedorTema';

export interface PropsBaldosa {
  readonly tono: 'azul' | 'marino';
  /** Ya traducidos por quien llama. */
  readonly titulo: string;
  readonly detalle: string;
  readonly dibujo: ReactNode;
  readonly alPulsar: () => void;
}

const ALTO_DEL_DIBUJO = 64;

export function Baldosa({ tono, ...props }: PropsBaldosa) {
  return (
    <ProveedorTono tono={tono}>
      <SobreLaCabecera>
        <Dentro {...props} />
      </SobreLaCabecera>
    </ProveedorTono>
  );
}

function Dentro({ titulo, detalle, dibujo, alPulsar }: Omit<PropsBaldosa, 'tono'>) {
  const { colores, espaciado, radios, tono } = useTema();
  return (
    <Pulsable
      onPress={alPulsar}
      accessibilityLabel={titulo}
      accessibilityHint={detalle}
      // La de al lado puede tener un renglón más: las dos acaban a la misma altura.
      estilo={{ flex: 1 }}
      estiloInterior={{
        flexGrow: 1,
        gap: espaciado.md,
        padding: espaciado.md,
        borderRadius: radios.lg,
        overflow: 'hidden',
        backgroundColor: colores.tonos[tono].cabecera,
        boxShadow: colores.sombraTarjeta,
      }}
    >
      <View {...CALLADO} style={{ height: ALTO_DEL_DIBUJO, justifyContent: 'flex-end' }}>
        {dibujo}
      </View>
      <View style={{ gap: 2 }}>
        <Texto nivel="subtitulo" serif>
          {titulo}
        </Texto>
        <Texto nivel="nota" tono="secundario">
          {detalle}
        </Texto>
      </View>
    </Pulsable>
  );
}

const LO_MENOS = 0.12;

/** Los siete días de una semana, cada uno tan alto como cosas tiene. El de hoy, en dorado. */
export function DiasDeLaSemanaEnBarras({
  cuantas,
  hoy,
}: {
  readonly cuantas: readonly number[];
  /** Cuál de los siete es hoy, o -1 si ninguno. */
  readonly hoy: number;
}) {
  const { colores, espaciado, radios, escena, tono } = useTema();
  const { punto } = colores.tonos[tono];
  // Con una sola cosa en toda la semana, su día no puede parecer lleno.
  const mas = Math.max(4, ...cuantas);
  return (
    <View
      style={{ height: '100%', flexDirection: 'row', alignItems: 'flex-end', gap: espaciado.xs }}
    >
      {cuantas.map((cuanta, i) => (
        <View
          key={i}
          style={{
            flex: 1,
            height: `${Math.max(LO_MENOS, cuanta / mas) * 100}%`,
            borderRadius: radios.sm,
            backgroundColor: i === hoy ? punto : escena.sobre,
            opacity: i === hoy ? 1 : cuanta === 0 ? 0.28 : 0.72,
          }}
        />
      ))}
    </View>
  );
}

/** El arco que recorre el día, y dónde asoma: la luna si es de noche, el sol si amanece. */
export function ArcoDelDia({ deNoche }: { readonly deNoche: boolean }) {
  const { colores, escena, tono } = useTema();
  const { linea, punto } = colores.tonos[tono];
  return (
    <Svg width="100%" height={ALTO_DEL_DIBUJO} viewBox="0 0 140 64" preserveAspectRatio="xMidYMax">
      <Path d="M4 62 A66 58 0 0 1 136 62" stroke={linea} strokeWidth={1.2} fill="none" />
      {deNoche ? (
        <>
          {/* La luna, con el trozo que le falta del color del cielo. */}
          <Circle cx={106} cy={20} r={13} fill={escena.lunaLlena.luz} />
          <Circle cx={100} cy={16} r={11} fill={colores.tonos[tono].cabecera} />
          {ESTRELLAS.map(([x, y, r]) => (
            <Circle key={x} cx={x} cy={y} r={r} fill={escena.sobre} opacity={0.8} />
          ))}
        </>
      ) : (
        <Circle cx={30} cy={16} r={12} fill={punto} />
      )}
    </Svg>
  );
}

const ESTRELLAS = [
  [22, 22, 1.4],
  [48, 10, 1],
  [70, 24, 1.2],
  [84, 8, 1.4],
  [128, 40, 1],
] as const;
