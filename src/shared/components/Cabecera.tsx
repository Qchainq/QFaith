// La cabecera de color de una pantalla: dice en qué parte de la aplicación se está antes de
// leer el título.
import { useRef, useState, type ReactNode } from 'react';
import {
  useWindowDimensions,
  View,
  type LayoutChangeEvent,
  type TextLayoutEvent,
} from 'react-native';

import { ALTO_OLA, LADO_DEL_ARCO, Ola, Orbita } from '@shared/components/dibujos/adornos';
import { Icono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { letraMaximaDe, letraSinPartir, Texto } from '@shared/components/Texto';
import { SobreLaCabecera, useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

/** Lo que se separa del borde de arriba, por debajo de la hora del teléfono. */
export const AIRE_ARRIBA = 7;

/**
 * Lo que escribe una persona puede no caber en dos líneas de las grandes. En letras, con la
 * de siempre y en el teléfono de `ANCHO_DE_REFERENCIA`.
 */
const TITULO_LARGO = 44;
/** Lo que crece uno largo. La cabecera no se va al bajar: más sería quedarse sin pantalla. */
const LETRA_DE_UNO_LARGO = 1.3;

export interface AlPulsarTitulo {
  /** Qué hace. Ya traducido por quien llama. */
  readonly pista: string;
  readonly abierto: boolean;
  readonly alPulsar: () => void;
}

export interface PropsCabecera {
  /** `null` si en su lugar va algo en la fila de los botones. */
  readonly titulo: string | null;
  readonly alPulsarTitulo?: AlPulsarTitulo | undefined;
  readonly descripcion?: string | undefined;
  /** La descripción dice quién puede leer lo que hay aquí. */
  readonly conCandado?: boolean;
  /** Los botones de arriba. Sin ninguno, el título sube a su sitio. */
  readonly fila?: ReactNode;
  /** Con el título en esa fila no hace falta más alto: lo de debajo se le acerca. */
  readonly baja?: boolean;
  readonly bajo?: ReactNode;
  /** Un dibujo suyo, detrás de lo escrito, en vez del arco. */
  readonly dibujo?: ReactNode;
  /** El sitio que pide ese dibujo. */
  readonly altoMinimo?: number;
  /** Lo que deja a su izquierda para lo escrito, en puntos. */
  readonly anchoLibre?: number;
  /** Lo que se le monta por debajo la primera tarjeta. */
  readonly montado?: number;
  readonly sinArco?: boolean;
  /** Al lado del título: el retrato del Perfil. */
  readonly junto?: ReactNode;
  /** Una línea más, debajo de la descripción. */
  readonly bajoLaDescripcion?: ReactNode;
  readonly conOla: boolean;
  /** En horizontal, donde lo escaso es el alto, el título va en la fila de los botones. */
  readonly compacta: boolean;
  /** Lo que tapa la franja del sistema. */
  readonly arriba: number;
  readonly lateral: number;
}

const LADO_DE_LA_FLECHA = 20;
const LADO_DEL_CANDADO = 13;
/** El retrato del Perfil, con su órbita y lo que lo separa del nombre. */
const ANCHO_DEL_RETRATO = 106;
const LETRA_JUNTO_AL_DIBUJO = 1.1;
/** Lo que mide lo escrito en el teléfono donde se tomó la medida de `anchoLibre`. */
const ANCHO_DE_REFERENCIA = 350;

export function Cabecera(props: PropsCabecera) {
  const { colores, tono } = useTema();
  return (
    <View
      style={{
        backgroundColor: colores.tonos[tono].cabecera,
        overflow: 'hidden',
        // Por encima de lo que se desplaza, que si no asomaría su sombra.
        zIndex: 1,
      }}
    >
      <SobreLaCabecera>
        <Dentro {...props} />
      </SobreLaCabecera>
    </View>
  );
}

/** Lo que ocupa el renglón más largo de un texto, y con qué se mide. */
function useAncho() {
  const [ancho, setAncho] = useState<number | null>(null);
  const deVerdad = useRef(false);
  return [
    ancho,
    {
      onTextLayout: ({ nativeEvent: { lines } }: TextLayoutEvent) => {
        deVerdad.current = true;
        setAncho(Math.max(0, ...lines.map((linea) => linea.width)));
      },
      // Lo que mide la caja, donde no se sabe lo que miden los renglones.
      onLayout: ({ nativeEvent }: LayoutChangeEvent) => {
        if (!deVerdad.current) setAncho(nativeEvent.layout.width);
      },
    },
  ] as const;
}

function Dentro({
  titulo,
  alPulsarTitulo,
  descripcion,
  conCandado = false,
  fila,
  baja = false,
  bajo,
  dibujo,
  altoMinimo = 0,
  anchoLibre,
  montado = 0,
  sinArco = false,
  junto,
  bajoLaDescripcion,
  conOla,
  compacta,
  arriba,
  lateral,
}: PropsCabecera) {
  const { colores, espaciado } = useTema();
  const { width, fontScale } = useWindowDimensions();
  const conBajo = bajo !== undefined && bajo !== null;
  const letra = Math.max(1, Math.min(fontScale, letraMaximaDe('tituloPrincipal')));
  const esLargo =
    ((titulo?.length ?? 0) * letra * ANCHO_DE_REFERENCIA) / (width - 2 * lateral) > TITULO_LARGO;
  const ola = conOla && !compacta;
  // El dibujo no crece: lo que la pantalla tenga de más es para lo escrito.
  const libre =
    anchoLibre === undefined || compacta
      ? undefined
      : anchoLibre + Math.max(0, width - 2 * lateral - ANCHO_DE_REFERENCIA);

  // El arco solo sale si no lo pisan el título ni lo de debajo. Se sabe al medirlos.
  const [ancho, medirTitulo] = useAncho();
  const [anchoDeAbajo, medirDescripcion] = useAncho();
  // El que se pulsa lleva detrás su flecha.
  const flecha = alPulsarTitulo === undefined ? 0 : espaciado.sm + LADO_DE_LA_FLECHA;
  const candado = conCandado ? LADO_DEL_CANDADO + espaciado.sm - 1 : 0;
  const cabeJuntoA = (escrito: number | null) =>
    escrito !== null && lateral + escrito < width - LADO_DEL_ARCO;
  const cabeElArco =
    !sinArco &&
    cabeJuntoA(ancho === null ? null : ancho + flecha) &&
    (descripcion === undefined ||
      cabeJuntoA(anchoDeAbajo === null ? null : anchoDeAbajo + candado));

  const nivel = compacta || esLargo ? 'tituloSecundario' : 'tituloPrincipal';
  const sitio =
    (libre ?? width - 2 * lateral - (junto === undefined ? 0 : ANCHO_DEL_RETRATO)) - flecha;
  const tope =
    libre !== undefined
      ? LETRA_JUNTO_AL_DIBUJO
      : esLargo
        ? LETRA_DE_UNO_LARGO
        : letraMaximaDe(nivel);

  const escrito =
    titulo === null ? null : (
      <Texto
        nivel={nivel}
        serif
        accessibilityRole="header"
        maxFontSizeMultiplier={Math.min(tope, letraSinPartir(titulo, nivel, sitio))}
        {...medirTitulo}
        style={{
          alignSelf: compacta ? 'center' : 'flex-start',
          flexShrink: 1,
          ...(libre === undefined ? {} : { maxWidth: libre }),
        }}
      >
        {titulo}
      </Texto>
    );
  const elTitulo =
    alPulsarTitulo === undefined ? (
      escrito
    ) : (
      <Pulsable
        onPress={alPulsarTitulo.alPulsar}
        accessibilityLabel={titulo ?? ''}
        accessibilityHint={alPulsarTitulo.pista}
        accessibilityLiveRegion="polite"
        estilo={{ alignSelf: compacta ? 'center' : 'flex-start' }}
        estiloInterior={{ flexDirection: 'row', alignItems: 'center', gap: espaciado.sm }}
      >
        {escrito}
        <Icono
          nombre={alPulsarTitulo.abierto ? 'plegar' : 'desplegar'}
          color={colores.textoSecundario}
          tamano={LADO_DE_LA_FLECHA}
        />
      </Pulsable>
    );

  const laDescripcion =
    descripcion === undefined ? null : (
      <View
        style={{
          flexDirection: 'row',
          gap: espaciado.sm - 1,
          ...(libre === undefined ? {} : { maxWidth: libre }),
        }}
      >
        {conCandado ? (
          <View style={{ paddingTop: 3 }}>
            <Icono nombre="privacidad" color={colores.textoSecundario} tamano={LADO_DEL_CANDADO} />
          </View>
        ) : null}
        <Texto nivel="nota" tono="secundario" {...medirDescripcion} style={{ flexShrink: 1 }}>
          {descripcion}
        </Texto>
      </View>
    );

  return (
    <View
      style={{
        minHeight: compacta ? 0 : arriba + altoMinimo,
        paddingTop: arriba + AIRE_ARRIBA,
        paddingHorizontal: lateral,
        paddingBottom: compacta
          ? espaciado.sm + espaciado.xs
          : baja
            ? conBajo
              ? espaciado.md
              : espaciado.sm + 2
            : ola
              ? ALTO_OLA + espaciado.sm
              : espaciado.ml + montado,
      }}
    >
      {compacta ? null : (dibujo ?? (cabeElArco ? <Orbita arriba={arriba} alta={ola} /> : null))}
      {ola ? <Ola /> : null}
      {compacta && titulo === null ? (
        fila
      ) : compacta ? (
        <View>
          <View style={{ minHeight: AREA_TACTIL_MINIMA, justifyContent: 'center' }}>
            {/* Deja a los lados el sitio de los botones, que van encima. */}
            <View style={{ alignItems: 'center', paddingHorizontal: 110 }}>{elTitulo}</View>
            <View style={{ position: 'absolute', left: 0, right: 0 }}>{fila}</View>
          </View>
        </View>
      ) : (
        <>
          {fila === undefined ? null : (
            <View style={{ minHeight: AREA_TACTIL_MINIMA, marginBottom: titulo === null ? 0 : 10 }}>
              {fila}
            </View>
          )}
          {titulo === null ? (
            laDescripcion
          ) : junto === undefined ? (
            <View style={{ gap: 3 }}>
              {elTitulo}
              {laDescripcion}
            </View>
          ) : (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: espaciado.md }}>
              {junto}
              <View style={{ flex: 1, gap: 2 }}>
                {elTitulo}
                {laDescripcion}
                {bajoLaDescripcion}
              </View>
            </View>
          )}
        </>
      )}
      {conBajo ? (
        <View
          style={{
            marginTop: compacta ? espaciado.sm : baja ? espaciado.sm + espaciado.xs : espaciado.md,
          }}
        >
          {bajo}
        </View>
      ) : null}
    </View>
  );
}
