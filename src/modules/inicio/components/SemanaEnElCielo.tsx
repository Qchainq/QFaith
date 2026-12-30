// La semana, en el cielo de Inicio: los últimos siete días suben por el arco hasta el sol,
// que es hoy.
//
// Un día con algo es un sol pequeño; uno sin nada, un anillo con su letra, que es un día
// más y no una falta (invariante 12). Hoy siempre luce: el sol sale igual, y lo que cambia
// cuando ya hay algo es que lleva su marca. De noche es la luna llena.
import { useEffect, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, Easing, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from 'react-native-svg';

import type { DiaDeLaSemana } from '@modules/progreso/models/semana';
import { CALLADO } from '@shared/components/dibujos/adornos';
import { deNoche, type HoraDelCielo } from '@shared/components/dibujos/Horizonte';
import { useHuecos } from '@shared/components/huecos';
import { Icono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Texto } from '@shared/components/Texto';
import { diaDeLaSemanaDe, escrituraDelCalendario } from '@shared/i18n/calendario';
import { useTema } from '@shared/theme/ProveedorTema';
import { useMovimientoReducido } from '@shared/theme/useMovimientoReducido';

/** Con poco alto, el arco se aplana y todo mide menos. */
const MEDIDAS = {
  normal: { sol: 28, dia: 15.5, vacio: 13.5, sube: 58, halo: 84 },
  justa: { sol: 25, dia: 14, vacio: 12.5, sube: 38, halo: 66 },
} as const;
/** Lo que se aparta el sol de ayer, para que los huecos se vean iguales. */
const APARTE = 13;
/** Va dentro de un círculo que no crece. */
const LETRA_MAXIMA = 1.15;
const CONTORNO = 1;

/** Los mares de la luna, en partes de su radio: lejos de lo escrito, que va en medio. */
const MARES = [
  { x: -0.62, y: -0.42, r: 0.17 },
  { x: 0.6, y: -0.5, r: 0.13 },
  { x: 0.42, y: 0.68, r: 0.2 },
  { x: -0.4, y: 0.72, r: 0.1 },
] as const;

export interface PropsSemanaEnElCielo {
  readonly hora: HoraDelCielo;
  /** Los últimos siete, con hoy al final. Vacío, solo el sol: aún no hay nada que contar. */
  readonly dias: readonly DiaDeLaSemana[];
  readonly justa?: boolean;
  readonly alPulsar: () => void;
}

/** Lo que ocupa de alto, desde lo más alto del sol hasta el primer día. */
export const altoDeLaSemana = (justa: boolean): number => {
  const { sol, sube, dia } = MEDIDAS[justa ? 'justa' : 'normal'];
  return sol + sube + dia;
};

/** Ocupa el ancho entero de la pantalla. */
export function SemanaEnElCielo({ hora, dias, justa = false, alPulsar }: PropsSemanaEnElCielo) {
  const { t, i18n } = useTranslation();
  const { escena, colores, movimiento } = useTema();
  const { lateral } = useHuecos();
  const { width } = useWindowDimensions();
  // Sin los dos puntos que lleva: rompen la referencia dentro del dibujo.
  const id = useId().replace(/\W/g, '');

  const { sol, dia: grande, vacio, sube, halo } = MEDIDAS[justa ? 'justa' : 'normal'];
  const desde = lateral + grande;
  const hasta = width - lateral - sol - 4;
  const paso = (hasta - desde - APARTE) / 6;
  const ySol = sol;
  const alto = altoDeLaSemana(justa);
  const altura = (x: number) => ySol + sube * ((hasta - x) / (hasta - desde)) ** 2;

  // La primera vez que se sabe, los días se encienden uno tras otro hasta hoy.
  const quieto = useMovimientoReducido();
  const [encendido] = useState(() => new Animated.Value(0));
  const hayDias = dias.length > 0;
  useEffect(() => {
    if (!hayDias) return undefined;
    const animacion = Animated.timing(encendido, {
      toValue: 1,
      duration: quieto ? 0 : movimiento.duracion.lenta * 2,
      easing: Easing.linear,
      useNativeDriver: true,
    });
    animacion.start();
    return () => animacion.stop();
  }, [encendido, hayDias, quieto, movimiento]);

  const noche = deNoche(hora);
  const iniciales = escrituraDelCalendario(i18n.language).inicialesDeLaSemana(1);
  const hoy = dias.at(-1);
  const antes = dias.slice(0, -1).map((uno, cual) => {
    const x = desde + cual * paso;
    return {
      ...uno,
      x,
      y: altura(x),
      radio: uno.conAlgo ? grande : vacio,
      letra: iniciales[diaDeLaSemanaDe(uno.dia) - 1],
    };
  });

  // El arco por el que van los días, de un borde al otro: sigue después de hoy. A trozos,
  // que por detrás de un anillo no se vea.
  const paradas = [
    { x: -10, radio: 0 },
    ...antes,
    { x: hasta, radio: sol },
    { x: width + 10, radio: 0 },
  ];
  const curvatura = sube / (hasta - desde) ** 2;
  const linea = paradas
    .slice(1)
    .map((parada, cual) => {
      const anterior = paradas[cual] ?? parada;
      const a = anterior.x + anterior.radio * 0.97;
      const b = parada.x - parada.radio * 0.97;
      const mando = (altura(a) + altura(b) - curvatura * (b - a) ** 2) / 2;
      return `M${a} ${altura(a)} Q${(a + b) / 2} ${mando} ${b} ${altura(b)}`;
    })
    .join(' ');

  const dibujo = (
    <View {...CALLADO} style={{ height: alto }}>
      <Svg
        width={halo * 2}
        height={halo * 2}
        style={{ position: 'absolute', left: hasta - halo, top: ySol - halo }}
      >
        <Defs>
          <RadialGradient id={`${id}halo`} cx="50%" cy="50%" r="50%">
            <Stop offset="0.28" stopColor={escena.sol} stopOpacity={noche ? 0.3 : 0.55} />
            <Stop offset="0.62" stopColor={escena.sol} stopOpacity={noche ? 0.1 : 0.18} />
            <Stop offset="1" stopColor={escena.sol} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={halo} cy={halo} r={halo} fill={`url(#${id}halo)`} />
      </Svg>
      <Svg width={width} height={alto + sube} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Path d={linea} stroke={escena.sobre} strokeOpacity={0.5} strokeWidth={1.5} fill="none" />
        <Circle cx={hasta} cy={ySol} r={sol} fill={noche ? escena.lunaLlena.luz : escena.sol} />
        {noche
          ? MARES.map(({ x, y, r }) => (
              <Circle
                key={x}
                cx={hasta + x * sol}
                cy={ySol + y * sol}
                r={r * sol}
                fill={escena.lunaLlena.mares}
              />
            ))
          : null}
      </Svg>
      {antes.map(({ dia, x, y, radio, conAlgo, letra }, cual) => (
        <Animated.View
          key={dia}
          style={{
            position: 'absolute',
            left: x - radio,
            top: y - radio,
            width: radio * 2,
            height: radio * 2,
            borderRadius: radio,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: conAlgo ? escena.sol : escena.cristalTenue,
            borderWidth: conAlgo ? CONTORNO : 1.5,
            borderColor: conAlgo ? escena.contornoDelSol : escena.cristalBorde,
            opacity: encendido.interpolate({
              inputRange: [cual / 8, (cual + 3) / 8],
              outputRange: [0, 1],
              extrapolate: 'clamp',
            }),
          }}
        >
          <Texto
            nivel="etiqueta"
            maxFontSizeMultiplier={LETRA_MAXIMA}
            style={{ color: conAlgo ? colores.tonos.dorado.sobre : escena.sobre }}
          >
            {letra}
          </Texto>
        </Animated.View>
      ))}
      {hoy === undefined ? null : (
        <View
          style={{
            position: 'absolute',
            left: hasta - sol,
            top: ySol - sol,
            width: sol * 2,
            height: sol * 2,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {hoy.conAlgo ? (
            <View style={{ marginTop: -3, marginBottom: -3 }}>
              <Icono nombre="hecho" color={colores.tonos.dorado.sobre} tamano={16} />
            </View>
          ) : null}
          <Texto
            nivel="etiqueta"
            maxFontSizeMultiplier={LETRA_MAXIMA}
            style={{ color: colores.tonos.dorado.sobre }}
          >
            {t('progreso.hoy')}
          </Texto>
        </View>
      )}
    </View>
  );

  if (!hayDias) return dibujo;
  return (
    // Con el dedo se abre desde cualquier día. En voz alta lo dice, una vez, el renglón de arriba.
    <Pulsable {...CALLADO} accessible={false} onPress={alPulsar}>
      {dibujo}
    </Pulsable>
  );
}
