// El paisaje de la bienvenida y del bloqueo: montes, un camino y el sol recorriendo su
// arco. El sol dice en qué paso se está, sin contar pasos.
//
// Se apoya abajo, que es donde están los montes, y lo de arriba es cielo: así cabe igual en
// un teléfono bajo que en una tableta.
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useId, useState } from 'react';
import { Animated, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import { CALLADO } from '@shared/components/dibujos/adornos';
import { useTema } from '@shared/theme/ProveedorTema';
import { useMovimientoReducido } from '@shared/theme/useMovimientoReducido';

/** El lienzo de los montes. */
const ANCHO = 390;
const ALTO = 344;
/** Lo más que ocupan de la pantalla: por encima va lo que se lee. */
const PARTE_DE_ABAJO = 0.41;

const MONTES = [
  'M0 28 C6.5 24.3 26 10.4 39 6 C52 1.6 65 0.9 78 1.5 C91 2.1 104 5.8 117 9.5 C130 13.2 143 21.3 156 23.5 C169 25.7 182 24.9 195 22.5 C208 20.1 221 13.1 234 9 C247 4.9 260 -0.8 273 -2 C286 -3.2 299 0.5 312 1.5 C325 2.5 338 5.5 351 4 C364 2.5 383.5 -5.6 390 -7.5 L390 344 L0 344 Z',
  'M0 66 C6.5 63.2 26 53.4 39 49.5 C52 45.6 65 43.5 78 42.5 C91 41.5 104 42.2 117 43.5 C130 44.8 143 47.2 156 50 C169 52.8 182 57.8 195 60 C208 62.2 221 63.4 234 63 C247 62.6 260 59.8 273 57.5 C286 55.2 299 51.8 312 49.5 C325 47.2 338 44.2 351 44 C364 43.8 383.5 47.3 390 48 L390 344 L0 344 Z',
  'M0 112 C6.5 109.5 26 100.8 39 97 C52 93.2 65 91 78 89.5 C91 88 104 87.7 117 88 C130 88.3 143 89.8 156 91.5 C169 93.2 182 95.7 195 98 C208 100.3 221 103.6 234 105.5 C247 107.4 260 109.2 273 109.5 C286 109.8 299 108.4 312 107 C325 105.6 338 102.2 351 101 C364 99.8 383.5 100.2 390 100 L390 344 L0 344 Z',
  'M0 168 C6.5 165.8 26 158 39 154.5 C52 151 65 148.7 78 147 C91 145.3 104 144.7 117 144.5 C130 144.3 143 144.9 156 146 C169 147.1 182 149.1 195 151 C208 152.9 221 155.6 234 157.5 C247 159.4 260 161.8 273 162.5 C286 163.2 299 163.1 312 162 C325 160.9 338 158 351 156 C364 154 383.5 151 390 150 L390 344 L0 344 Z',
] as const;

const CAMINO =
  'M258 78 C257.9 79 259 81 257.5 84 C256 87 252.9 92 249 96 C245.1 100 238.2 104 234 108 C229.8 112 225.6 116.7 223.5 120 C221.4 123.3 221.3 125 221.5 128 C221.7 131 221.8 134.3 224.5 138 C227.2 141.7 231.9 146 237.5 150 C243.1 154 251.2 158 258 162 C264.8 166 272.6 170 278.5 174 C284.4 178 290.1 182 293.5 186 C296.9 190 298.9 193 299 198 C299.1 203 298.5 209.7 294 216 C289.5 222.3 281 229 272 236 C263 243 252 249.7 240 258 C228 266.3 213.2 275 200 286 C186.8 297 169.2 314.4 161 324 C152.8 333.6 152.2 340.2 150.5 344 L225.5 344 C225.8 340.2 225.1 330.9 227.5 324 C229.9 317.1 233.9 309.3 240 302 C246.1 294.7 254.7 288 264 280 C273.3 272 286.7 262.7 296 254 C305.3 245.3 315.1 236 320 228 C324.9 220 325.8 213 325.5 206 C325.2 199 321.7 191.3 318.5 186 C315.3 180.7 311.8 178 306.5 174 C301.2 170 294.2 166 287 162 C279.8 158 270.1 154 263 150 C255.9 146 248.5 141.7 244.5 138 C240.5 134.3 239.5 131 239 128 C238.5 125 239.8 123.3 241.5 120 C243.2 116.7 246.8 112 249.5 108 C252.2 104 255.8 99.8 257.5 96 C259.2 92.2 259.6 86.8 260 85 Z';

/** El arco del sol, medido en ese mismo lienzo y desde donde empiezan los montes. */
const RADIO = 170.4;
const CENTRO = 60;
const SOL = 29;

/** Dónde está el sol en cada paso: asomando, a media mañana y en lo más alto. */
const PASOS = [
  { angulo: -64.7, tamano: 0.9 },
  { angulo: -35.1, tamano: 1 },
  { angulo: 0, tamano: 1.1 },
] as const;
const CIELOS = ['amanecer', 'manana', 'mediodia'] as const;

const enElArco = (angulo: number) => {
  const radianes = (angulo * Math.PI) / 180;
  return { x: RADIO * Math.sin(radianes), y: CENTRO - RADIO * Math.cos(radianes) };
};

/** Entre dos pasos pasa por el arco, y no en línea recta. */
const RECORRIDO = [0, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2].map((avance) => {
  const desde = PASOS[Math.floor(avance)] ?? PASOS[2];
  const hasta = PASOS[Math.ceil(avance)] ?? PASOS[2];
  const resto = avance % 1;
  return { avance, ...enElArco(desde.angulo + (hasta.angulo - desde.angulo) * resto) };
});

/** Dónde empiezan los montes, y a cuánto está un punto del lienzo de la pantalla. */
const medidas = (width: number, height: number) => {
  const altoDeMontes = Math.min((ALTO * width) / ANCHO, height * PARTE_DE_ABAJO);
  return { altoDeMontes, escala: altoDeMontes / ALTO, horizonte: height - altoDeMontes };
};

/** Hasta dónde baja el cielo limpio: desde ahí van el arco y el sol. */
export const altoDelCielo = (width: number, height: number): number => {
  const { escala, horizonte } = medidas(width, height);
  return horizonte - (RADIO - CENTRO) * escala;
};

export interface PropsPaisaje {
  /** De día, por qué paso va el sol. `noche`: se ha puesto. */
  readonly sol: 0 | 1 | 2 | 'noche';
  /** Lo escrito llega hasta el arco: se queda en una sombra de sí mismo, y se puede leer. */
  readonly cubierto?: boolean;
}

const APENAS = 0.16;

export function Paisaje({ sol, cubierto = false }: PropsPaisaje) {
  const { escena, movimiento } = useTema();
  const { width, height } = useWindowDimensions();
  const quieto = useMovimientoReducido();
  // Sin los dos puntos que lleva: rompen la referencia dentro del dibujo.
  const id = useId().replace(/\W/g, '');
  const deNoche = sol === 'noche';
  const paso = deNoche ? 0 : sol;

  const [avance] = useState(() => new Animated.Value(paso));
  useEffect(() => {
    if (quieto) {
      avance.setValue(paso);
      return;
    }
    Animated.timing(avance, {
      toValue: paso,
      duration: movimiento.duracion.lenta * 1.6,
      useNativeDriver: true,
    }).start();
  }, [avance, paso, quieto, movimiento]);

  const { altoDeMontes, escala, horizonte } = medidas(width, height);
  const en = (medida: number) => medida * escala;
  const momento = deNoche ? 'noche' : 'dia';
  const montes = escena.montes[momento];
  const arboles = escena.arboles[momento];
  const halo = en(SOL * 2.9);

  return (
    <View {...CALLADO} style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}>
      {(deNoche ? (['anochecer'] as const) : CIELOS).map((cual, i) => (
        <Animated.View
          key={cual}
          style={[
            styles.arriba,
            {
              height: horizonte + en(30),
              // Cada uno tapa al de antes: no llega a verse el fondo entre los dos.
              opacity:
                i === 0
                  ? 1
                  : avance.interpolate({
                      inputRange: [i - 1, i],
                      outputRange: [0, 1],
                      extrapolate: 'clamp',
                    }),
            },
          ]}
        >
          <LinearGradient
            colors={escena.cielo[cual].colores}
            locations={escena.cielo[cual].alturas}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
      ))}

      {deNoche ? (
        <Svg
          width={en(240)}
          height={en(130)}
          style={{ position: 'absolute', left: width / 2 - en(120), top: horizonte - en(70) }}
        >
          <Defs>
            <RadialGradient id={`${id}ocaso`} cx="50%" cy="72%" rx="50%" ry="72%">
              <Stop offset="0" stopColor={escena.sol} stopOpacity={0.85} />
              <Stop offset="1" stopColor={escena.sol} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect width="100%" height="100%" fill={`url(#${id}ocaso)`} />
        </Svg>
      ) : null}

      <Svg
        width={en(RADIO * 2 + 12)}
        height={en(RADIO)}
        viewBox={`${-RADIO - 6} ${CENTRO - RADIO - 6} ${RADIO * 2 + 12} ${RADIO}`}
        style={{
          position: 'absolute',
          left: width / 2 - en(RADIO + 6),
          top: horizonte - en(RADIO - CENTRO + 6),
          opacity: cubierto ? APENAS : 1,
        }}
      >
        <Circle
          cx={0}
          cy={CENTRO}
          r={RADIO}
          fill="none"
          stroke={escena.sobre}
          strokeOpacity={0.45}
          strokeWidth={1.2}
        />
        {deNoche
          ? null
          : PASOS.map(({ angulo }) => {
              const { x, y } = enElArco(angulo);
              return <Circle key={angulo} cx={x} cy={y} r={4.2} fill={escena.sobre} />;
            })}
      </Svg>

      {deNoche ? null : (
        <Animated.View
          style={{
            position: 'absolute',
            left: width / 2 - halo,
            top: horizonte - halo,
            opacity: cubierto ? APENAS : 1,
            transform: [
              {
                translateX: avance.interpolate({
                  inputRange: RECORRIDO.map((punto) => punto.avance),
                  outputRange: RECORRIDO.map((punto) => en(punto.x)),
                }),
              },
              {
                translateY: avance.interpolate({
                  inputRange: RECORRIDO.map((punto) => punto.avance),
                  outputRange: RECORRIDO.map((punto) => en(punto.y)),
                }),
              },
              {
                scale: avance.interpolate({
                  inputRange: [0, 1, 2],
                  outputRange: PASOS.map(({ tamano }) => tamano),
                }),
              },
            ],
          }}
        >
          <Svg width={halo * 2} height={halo * 2}>
            <Defs>
              <RadialGradient id={`${id}halo`} cx="50%" cy="50%" r="50%">
                <Stop offset="0.3" stopColor={escena.sol} stopOpacity={0.62} />
                <Stop offset="0.66" stopColor={escena.sol} stopOpacity={0.2} />
                <Stop offset="1" stopColor={escena.sol} stopOpacity={0} />
              </RadialGradient>
            </Defs>
            <Circle cx={halo} cy={halo} r={halo} fill={`url(#${id}halo)`} />
            <Circle cx={halo} cy={halo} r={en(SOL)} fill={escena.sol} />
          </Svg>
        </Animated.View>
      )}

      {/* Los montes se estiran a lo ancho. El camino y los árboles, no: se deformarían. */}
      <Svg
        // De lado a lado lo mide el sistema: con una cifra, a algunos Android les falta un píxel.
        width="100%"
        height={altoDeMontes + en(10)}
        viewBox={`0 -10 ${ANCHO} ${ALTO + 10}`}
        preserveAspectRatio="none"
        style={[styles.abajo, styles.deLadoALado]}
      >
        {MONTES.map((d, i) => (
          <Path key={d.slice(0, 8)} d={d} fill={montes[i] ?? montes[3]} />
        ))}
      </Svg>
      <Svg
        width={en(ANCHO)}
        height={altoDeMontes}
        viewBox={`0 0 ${ANCHO} ${ALTO}`}
        style={[styles.abajo, { left: (width - en(ANCHO)) / 2 }]}
      >
        <Path d={CAMINO} fill={escena.camino[momento]} />
        <Rect x={75.4} y={138} width={2.8} height={14} fill={escena.arboles.tronco} />
        <Rect x={99.4} y={150} width={2.8} height={11} fill={escena.arboles.tronco} />
        <Path d="M66 140 C66 122 70 100 76.8 100 C83.6 100 87.6 122 87.6 140 Z" fill={arboles[0]} />
        <Path
          d="M92 152 C92 136 95.4 120 100.8 120 C106.2 120 109.6 136 109.6 152 Z"
          fill={arboles[1]}
        />
        <Ellipse cx={76.8} cy={140} rx={10.8} ry={1.2} fill={arboles[0]} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  arriba: { position: 'absolute', top: 0, left: 0, right: 0 },
  abajo: { position: 'absolute', left: 0, bottom: 0 },
  deLadoALado: { right: 0 },
});
