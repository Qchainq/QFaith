// Una ficha: un toque para elegir, filtrar o ir a algo. Van varias juntas, en una
// línea que se desliza o partiéndose en las que hagan falta.
import { createContext, useCallback, useContext, useRef, type ReactNode } from 'react';
import { ScrollView, View, type LayoutRectangle } from 'react-native';

import { useHuecos } from '@shared/components/huecos';
import { Icono, type NombreIcono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Relleno } from '@shared/components/Relleno';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA, type NombreTinte } from '@shared/theme/tokens';

/** En una línea que se desliza, dónde está la elegida. */
const ContextoElegida = createContext<((caja: LayoutRectangle) => void) | null>(null);

export interface PropsFicha {
  /** Ya traducida por quien llama. */
  readonly etiqueta: string;
  /** Cómo se lee en voz alta, si lo escrito no basta. */
  readonly nombre?: string;
  readonly icono?: NombreIcono;
  /** Se está usando. */
  readonly elegida?: boolean;
  /** Algo puesto, como una etiqueta o una persona: tocarla lo quita. */
  readonly conAspa?: boolean;
  /** Abre algo debajo. */
  readonly despliega?: boolean;
  /** Hace algo, en vez de elegir lo que se ve. */
  readonly accion?: boolean;
  /** Va siempre de este color, elegida o no. */
  readonly tinte?: NombreTinte;
  /** Al final de las puestas, para poner otra: solo lo escrito, sin su píldora. */
  readonly suelta?: boolean;
  /** Lo que no quepa se corta con «…». Entonces `nombre` lo dice entero. */
  readonly enUnaLinea?: boolean;
  readonly deshabilitada?: boolean;
  readonly alPulsar: () => void;
}

export function Ficha({
  etiqueta,
  nombre = etiqueta,
  icono,
  elegida = false,
  conAspa = false,
  despliega = false,
  tinte = conAspa ? 'acento' : undefined,
  accion = false,
  suelta = false,
  enUnaLinea = false,
  deshabilitada = false,
  alPulsar,
}: PropsFicha) {
  const { colores, boton, enLaCabecera, espaciado, radios } = useTema();
  const alColocarElegida = useContext(ContextoElegida);
  const pareja = tinte === undefined ? undefined : colores.tintes[tinte];
  const color =
    pareja !== undefined
      ? pareja.color
      : elegida
        ? colores.sobreRelleno
        : suelta || accion
          ? colores.acento
          : colores.textoPrincipal;
  const ficha = (
    <Pulsable
      onPress={alPulsar}
      disabled={deshabilitada}
      accessibilityLabel={nombre}
      accessibilityState={{
        ...(accion ? {} : { selected: elegida }),
        disabled: deshabilitada,
      }}
      estiloInterior={{
        minHeight: AREA_TACTIL_MINIMA,
        flexDirection: 'row',
        alignItems: 'center',
        gap: espaciado.xs + 2,
        paddingHorizontal: suelta ? espaciado.sm : espaciado.md - 1,
        // Una de dos renglones no toca el borde.
        paddingVertical: espaciado.xs,
        borderRadius: radios.completo,
        ...(suelta
          ? {}
          : {
              borderWidth: 1,
              borderColor: pareja?.fondo ?? (elegida ? colores.relleno : colores.fichaBorde),
              backgroundColor: pareja?.fondo ?? (elegida ? colores.relleno : colores.ficha),
              boxShadow: colores.fichaSombra,
            }),
        opacity: deshabilitada ? 0.5 : 1,
      }}
      // Sin esto, una larga se sale por la derecha en vez de partirse.
      estilo={{ flexShrink: 1 }}
    >
      {elegida && pareja === undefined && !enLaCabecera ? <Relleno color={boton} /> : null}
      {icono === undefined ? null : (
        <Icono
          nombre={icono}
          color={elegida || pareja !== undefined ? color : colores.acento}
          tamano={16}
        />
      )}
      <Texto
        nivel="etiqueta"
        style={{ color, flexShrink: 1 }}
        {...(enUnaLinea ? { numberOfLines: 1 } : {})}
      >
        {etiqueta}
      </Texto>
      {conAspa || despliega ? (
        <Icono nombre={conAspa ? 'cerrar' : 'desplegar'} color={color} tamano={16} />
      ) : null}
    </Pulsable>
  );
  return alColocarElegida === null ? (
    ficha
  ) : (
    <View
      {...(elegida ? { onLayout: ({ nativeEvent }) => alColocarElegida(nativeEvent.layout) } : {})}
    >
      {ficha}
    </View>
  );
}

export interface PropsFichas {
  readonly children: ReactNode;
  /** Una sola línea que se desliza, para lo que va encima de una lista. */
  readonly enLinea?: boolean;
}

export function Fichas({ children, enLinea = false }: PropsFichas) {
  const { espaciado } = useTema();
  const { lateral } = useHuecos();
  // Al abrirse, la elegida se ve; de varias, la primera. Después manda el dedo: quien toca una ya
  // la está viendo. Lo que mide la línea y dónde están las elegidas llega en cualquier orden.
  const linea = useRef<ScrollView>(null);
  const ancho = useRef<number | null>(null);
  const elegida = useRef<LayoutRectangle | null>(null);
  const colocada = useRef(false);
  const siSeSabe = useCallback((): void => {
    if (colocada.current || ancho.current === null || elegida.current === null) return;
    colocada.current = true;
    const { x, width } = elegida.current;
    if (x + width + lateral > ancho.current) {
      linea.current?.scrollTo({ x: Math.max(0, x - lateral), animated: false });
    }
  }, [lateral]);
  const alColocarElegida = useCallback(
    (caja: LayoutRectangle): void => {
      if (elegida.current === null || caja.x < elegida.current.x) elegida.current = caja;
      siSeSabe();
    },
    [siSeSabe],
  );
  return enLinea ? (
    // Hasta el borde de la pantalla: cortada por el margen, no parece que siga.
    <ScrollView
      ref={linea}
      onLayout={({ nativeEvent }) => {
        ancho.current = nativeEvent.layout.width;
        siSeSabe();
      }}
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      // La sombra de las fichas no se corta por abajo.
      style={{ marginHorizontal: -lateral, marginVertical: -espaciado.sm, flexGrow: 0 }}
      contentContainerStyle={{
        gap: espaciado.sm,
        paddingHorizontal: lateral,
        paddingVertical: espaciado.sm,
      }}
    >
      <ContextoElegida value={alColocarElegida}>{children}</ContextoElegida>
    </ScrollView>
  ) : (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: espaciado.sm }}>{children}</View>
  );
}
