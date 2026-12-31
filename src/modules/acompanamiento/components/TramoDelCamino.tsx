// Una etapa en el camino de alguien: su piedra a la izquierda, unida a las demás por un hilo, y
// lo que se sabe de ella en su tarjeta, que se abre y se cierra.
//
// Las de antes y las de después se ven iguales. Solo se distingue por dónde va ahora: marcar lo
// pasado como hecho lo convertiría en una escalera (invariante 12).
import { useRef, type ReactNode } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Svg, { Line } from 'react-native-svg';

import { Tramo } from '@shared/components/Desplazable';
import { CALLADO } from '@shared/components/dibujos/adornos';
import { useHuecos } from '@shared/components/huecos';
import { Icono } from '@shared/components/Icono';
import { Insignia } from '@shared/components/Insignia';
import { Pulsable } from '@shared/components/Pulsable';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { esLetraGrande } from '@shared/theme/dimensiones';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

const ANCHO_DEL_HILO = 28;
const PIEDRA = { ahora: 20, otra: 12 } as const;

export interface PropsTramoDelCamino {
  /** Ya traducidos por quien llama. */
  readonly nombre: string;
  /** Dice que va por aquí. Sin ello, no. */
  readonly ahora?: string | undefined;
  readonly sitio: 'primero' | 'medio' | 'ultimo';
  readonly abierto: boolean;
  readonly alAlternar: () => void;
  /** Se acaba de abrir, y ya está en su sitio: a qué altura del camino hay que bajar para verlo. */
  readonly alAbrirse: (y: number) => void;
  readonly children: ReactNode;
}

export function TramoDelCamino({
  nombre,
  ahora,
  sitio,
  abierto,
  alAlternar,
  alAbrirse,
  children,
}: PropsTramoDelCamino) {
  const { colores, espaciado } = useTema();
  const { tapadoArriba = 0 } = useHuecos();
  const letraGrande = esLetraGrande(useWindowDimensions().fontScale);
  const recienAbierto = useRef(false);
  const altoDeCabecera = AREA_TACTIL_MINIMA + espaciado.md;

  return (
    <Tramo
      alColocar={({ nativeEvent: { layout } }) => {
        // Solo al abrirlo: después se está leyendo, y no se mueve bajo el dedo.
        if (!recienAbierto.current) return;
        recienAbierto.current = false;
        alAbrirse(layout.y - tapadoArriba - espaciado.md);
      }}
      style={{ flexDirection: 'row', gap: espaciado.sm }}
    >
      {/* Con la letra grande, su sitio hace más falta para leer. */}
      {letraGrande ? null : (
        <View {...CALLADO} style={{ width: ANCHO_DEL_HILO, alignItems: 'center' }}>
          <Hilo
            desde={sitio === 'primero' ? altoDeCabecera / 2 : 0}
            hasta={sitio === 'ultimo' ? altoDeCabecera / 2 : null}
          />
          <View style={{ height: altoDeCabecera, justifyContent: 'center' }}>
            <Piedra ahora={ahora !== undefined} />
          </View>
        </View>
      )}
      <View style={{ flex: 1, paddingBottom: sitio === 'ultimo' ? 0 : espaciado.sm }}>
        <Superficie relleno="md" separacion="md" estilo={{ paddingVertical: 0 }}>
          <Pulsable
            onPress={() => {
              recienAbierto.current = !abierto;
              alAlternar();
            }}
            accessibilityLabel={ahora === undefined ? nombre : `${nombre}. ${ahora}`}
            accessibilityState={{ expanded: abierto }}
            estiloInterior={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: espaciado.sm,
              minHeight: altoDeCabecera,
              paddingVertical: espaciado.sm + espaciado.xs,
            }}
          >
            <View style={{ flex: 1, gap: espaciado.xs }}>
              <Texto nivel="subtitulo" serif>
                {nombre}
              </Texto>
              {ahora === undefined ? null : <Insignia tinte="arcilla" texto={ahora} />}
            </View>
            <Icono
              nombre={abierto ? 'plegar' : 'desplegar'}
              color={colores.textoTenue}
              tamano={20}
            />
          </Pulsable>
          {abierto ? (
            <Tramo style={{ gap: espaciado.ml, paddingBottom: espaciado.md }}>{children}</Tramo>
          ) : null}
        </Superficie>
      </View>
    </Tramo>
  );
}

function Piedra({ ahora }: { readonly ahora: boolean }) {
  const { colores, radios } = useTema();
  const lado = PIEDRA[ahora ? 'ahora' : 'otra'];
  return (
    <View
      style={{
        width: lado,
        height: lado,
        borderRadius: radios.completo,
        backgroundColor: ahora ? colores.doradoVivo : colores.fondoElevado,
        borderWidth: ahora ? 3 : 2,
        borderColor: ahora ? colores.fondoElevado : colores.tintes.arcilla.vivo,
        ...(ahora ? { boxShadow: colores.fichaSombra } : {}),
      }}
    />
  );
}

/** A puntos, como un sendero en un mapa. `hasta` a `null`, hasta abajo del todo. */
function Hilo({ desde, hasta }: { readonly desde: number; readonly hasta: number | null }) {
  const { colores } = useTema();
  return (
    <View
      style={{
        position: 'absolute',
        top: desde,
        ...(hasta === null ? { bottom: 0 } : { height: hasta }),
        left: 0,
        width: ANCHO_DEL_HILO,
      }}
    >
      <Svg width={ANCHO_DEL_HILO} height="100%">
        <Line
          x1={ANCHO_DEL_HILO / 2}
          y1="0"
          x2={ANCHO_DEL_HILO / 2}
          y2="100%"
          stroke={colores.tintes.arcilla.vivo}
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeDasharray="0.1 8"
        />
      </Svg>
    </View>
  );
}
