// El anillo de una meta. Hasta siete, un tramo por cada vez que quiere hacerlo; con más, una
// línea seguida. Se llena despacio, una vez, y al llegar se cierra y se hace de sol.
//
// Solo dibuja: lo que se lee en voz alta lo dice quien lo pone.
import { useEffect, useId, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from 'react-native-svg';

import { CALLADO } from '@shared/components/dibujos/adornos';
import { Icono, type NombreIcono } from '@shared/components/Icono';
import { useMovimientoReducido } from '@shared/theme/useMovimientoReducido';
import { useTema } from '@shared/theme/ProveedorTema';
import type { NombreTono } from '@shared/theme/tokens';

export interface PropsAnillo {
  readonly lado: number;
  readonly hecho: number;
  readonly cuanto: number;
  /** Ya está: lo que quería, o más. */
  readonly llego: boolean;
  readonly tono: NombreTono;
  /** Lo que va en medio. */
  readonly icono: NombreIcono;
  /** Cuánto espera a empezar: varios juntos se llenan uno detrás de otro. */
  readonly espera?: number;
}

const Trazo = Animated.createAnimatedComponent(Path);

/** Con más de siete tramos ya no se cuentan de un vistazo. */
const TRAMOS_COMO_MUCHO = 7;
/** Todo, en partes del lado: así es el mismo anillo grande y pequeño. */
const GROSOR = 0.082;
const AL_BORDE = 0.055;
/** Lo que se ve de hueco entre dos tramos, contado en gruesos. */
const HUECO = 0.62;
const ICONO = 0.27;
/** Lo que sale el resplandor del sol por fuera. */
const RESPLANDOR = 0.13;

const enElAro = (centro: number, radio: number, grados: number): string => {
  const angulo = ((grados - 90) * Math.PI) / 180;
  return `${centro + radio * Math.cos(angulo)} ${centro + radio * Math.sin(angulo)}`;
};

/** De un punto a otro del aro. Una vuelta entera son dos medias: un arco no puede cerrarse. */
function tramo(centro: number, radio: number, desde: number, hasta: number): string {
  const punto = (grados: number) => enElAro(centro, radio, grados);
  const arco = (grados: number, largo: 0 | 1) => `A${radio} ${radio} 0 ${largo} 1 ${punto(grados)}`;
  return hasta - desde >= 359.9
    ? `M${punto(desde)} ${arco(desde + 180, 0)} ${arco(desde + 360, 0)}`
    : `M${punto(desde)} ${arco(hasta, hasta - desde > 180 ? 1 : 0)}`;
}

export function Anillo({ lado, hecho, cuanto, llego, tono, icono, espera = 0 }: PropsAnillo) {
  const { colores, escena, movimiento } = useTema();
  const quieto = useMovimientoReducido();
  // Sin los dos puntos que lleva: rompen la referencia dentro del dibujo.
  const id = useId().replace(/\W/g, '');

  const grosor = lado * GROSOR;
  const centro = lado / 2;
  const radio = centro - lado * AL_BORDE - grosor / 2;
  // Una predicación sin pasos todavía no quiere ninguno: su anillo está entero y vacío.
  const quiere = Math.max(1, cuanto);

  // Cuántas lleva, contando partes: a medias, el último tramo está a medio llenar.
  const [avance] = useState(() => new Animated.Value(0));
  const [sol] = useState(() => new Animated.Value(0));
  const yaEntro = useRef(false);
  const lleno = Math.min(hecho, quiere);
  useEffect(() => {
    // La espera es solo al entrar: al marcar una después, responde al momento.
    const delay = yaEntro.current ? 0 : espera;
    yaEntro.current = true;
    if (quieto) {
      avance.setValue(lleno);
      sol.setValue(llego ? 1 : 0);
      return undefined;
    }
    const easing = Easing.bezier(...movimiento.curva);
    const animacion = Animated.sequence([
      Animated.timing(avance, {
        toValue: lleno,
        delay,
        duration: movimiento.duracion.lenta * 2,
        easing,
        useNativeDriver: false,
      }),
      Animated.timing(sol, {
        toValue: llego ? 1 : 0,
        duration: movimiento.duracion.lenta,
        easing,
        useNativeDriver: false,
      }),
    ]);
    animacion.start();
    return () => animacion.stop();
  }, [avance, sol, lleno, llego, quieto, espera, movimiento]);

  const cuantos = quiere <= TRAMOS_COMO_MUCHO ? quiere : 1;
  // Las puntas redondas sobresalen medio grueso por cada lado.
  const aire = cuantos === 1 ? 0 : ((grosor * (1 + HUECO)) / radio) * (180 / Math.PI);
  const paso = 360 / cuantos;
  const grados = paso - aire;
  const largo = (radio * grados * Math.PI) / 180;
  const porTramo = quiere / cuantos;
  const tramos = Array.from({ length: cuantos }, (_nada, cual) => {
    const desde = cual * paso + aire / 2;
    return { cual, d: tramo(centro, radio, desde, desde + grados) };
  });

  const tinte = colores.tintes[tono];
  const enMedio = (color: string) => (
    <View style={styles.enMedio}>
      <Icono nombre={icono} tamano={Math.round(lado * ICONO)} color={color} />
    </View>
  );
  const fuera = lado * RESPLANDOR;
  const conSol = lado + fuera * 2;

  return (
    <View {...CALLADO} style={{ width: lado, height: lado }}>
      <Animated.View
        style={{
          position: 'absolute',
          left: -fuera,
          top: -fuera,
          opacity: sol,
          pointerEvents: 'none',
        }}
      >
        <Svg width={conSol} height={conSol}>
          <Defs>
            <RadialGradient id={`${id}sol`} cx="50%" cy="50%" r="50%">
              <Stop offset={(lado / conSol) * 0.94} stopColor={escena.sol} stopOpacity={0.6} />
              <Stop offset="1" stopColor={escena.sol} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx={conSol / 2} cy={conSol / 2} r={conSol / 2} fill={`url(#${id}sol)`} />
        </Svg>
      </Animated.View>
      <View
        style={[
          StyleSheet.absoluteFill,
          {
            borderRadius: centro,
            backgroundColor: colores.fondoElevado,
            boxShadow: colores.sombraTarjeta,
          },
        ]}
      />
      {/* Al llegar se va del todo: si no, asomaría por el borde del sol. */}
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: Animated.subtract(1, sol) }]}>
        <Svg width={lado} height={lado}>
          {tramos.map(({ cual, d }) => (
            <Path
              key={cual}
              d={d}
              stroke={tinte.fondo}
              strokeWidth={grosor}
              strokeLinecap="round"
              fill="none"
            />
          ))}
          {tramos.map(({ cual, d }) => {
            const desde = cual * porTramo;
            return (
              <Trazo
                key={cual}
                d={d}
                stroke={tinte.vivo}
                strokeWidth={grosor}
                strokeLinecap="round"
                fill="none"
                strokeDasharray={[largo, largo * 2]}
                strokeDashoffset={avance.interpolate({
                  inputRange: [desde, desde + porTramo],
                  outputRange: [largo, 0],
                  extrapolate: 'clamp',
                })}
                // Sin nada todavía, la punta redonda dejaría un punto suelto.
                opacity={avance.interpolate({
                  inputRange: [desde, desde + porTramo * 0.02],
                  outputRange: [0, 1],
                  extrapolate: 'clamp',
                })}
              />
            );
          })}
        </Svg>
        {enMedio(tinte.color)}
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: sol }]}>
        <Svg width={lado} height={lado}>
          <Circle cx={centro} cy={centro} r={centro} fill={colores.tintes.dorado.fondo} />
          <Circle
            cx={centro}
            cy={centro}
            r={radio}
            stroke={colores.doradoVivo}
            strokeWidth={grosor}
            fill="none"
          />
        </Svg>
        {enMedio(colores.tintes.dorado.color)}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  enMedio: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
});
