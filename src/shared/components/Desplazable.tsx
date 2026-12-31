// El cuerpo de una pantalla que no cabe entero. Su contenido
// pasa por detrás de la barra de pestañas, y aun así se puede leer hasta el final.
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useImperativeHandle,
  useRef,
  type ReactNode,
  type Ref,
} from 'react';
import {
  ScrollView,
  View,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { CabeceraQueSeVa } from '@shared/components/CabeceraQueSeVa';
import { useHuecos } from '@shared/components/huecos';
import { useVolverAlSitio, type Marco, type Sitio } from '@shared/components/sitio';
import { useMovimientoReducido } from '@shared/theme/useMovimientoReducido';
import { useTema } from '@shared/theme/ProveedorTema';
import type { espaciado } from '@shared/theme/tokens';

export type { Marco };

/**
 * Baja lo justo para que se vea entero lo que se acaba de abrir. Si ya se ve, no se
 * mueve. `null` fuera de un `Desplazable`.
 */
export const ContextoTraerALaVista = createContext<((marco: Marco) => void) | null>(null);

/**
 * Por dónde se abre, la primera vez, si desde arriba no se ve. El marco es de algo que es
 * hijo directo del cuerpo, o ya sumado.
 */
const ContextoAbrirPor = createContext<((marco: Marco) => void) | null>(null);

/**
 * Para una lista por partes en la que una de sus líneas es la que se busca. Se da la altura
 * de la parte y, dentro de ella, la de la línea; el sistema puede decirlas en cualquier orden.
 */
export function useAbrirPor(): {
  readonly alColocarParte: (evento: LayoutChangeEvent) => void;
  readonly alColocarLinea: (evento: LayoutChangeEvent) => void;
} {
  const abrir = useContext(ContextoAbrirPor);
  const parte = useRef<number | null>(null);
  const linea = useRef<Marco | null>(null);
  const siSeSabe = (): void => {
    if (parte.current === null || linea.current === null) return;
    const { y, height } = linea.current;
    abrir?.({ y: parte.current + y, height });
  };
  return {
    alColocarParte: ({ nativeEvent }) => {
      parte.current = nativeEvent.layout.y;
      siSeSabe();
    },
    alColocarLinea: ({ nativeEvent }) => {
      linea.current = nativeEvent.layout;
      siSeSabe();
    },
  };
}

/**
 * Un trozo del cuerpo que tiene dentro algo que se abre. Lo de dentro solo sabe a qué
 * altura está de este trozo, y hay que sumarle la del trozo.
 */
export function Tramo({
  children,
  style,
  alColocar,
  seTrae = false,
}: {
  readonly children: ReactNode;
  readonly style?: StyleProp<ViewStyle>;
  readonly alColocar?: (evento: LayoutChangeEvent) => void;
  /** Sale porque se acaba de pedir: al aparecer se trae a la vista. */
  readonly seTrae?: boolean;
}) {
  const traer = useContext(ContextoTraerALaVista);
  const aqui = useRef(0);
  const porTraer = useRef(seTrae);
  const desdeAqui = useCallback(
    ({ y, height }: Marco): void => traer?.({ y: aqui.current + y, height }),
    [traer],
  );
  return (
    <ContextoTraerALaVista value={desdeAqui}>
      <View
        style={style}
        onLayout={(evento) => {
          aqui.current = evento.nativeEvent.layout.y;
          alColocar?.(evento);
          if (!porTraer.current) return;
          porTraer.current = false;
          traer?.(evento.nativeEvent.layout);
        }}
      >
        {children}
      </View>
    </ContextoTraerALaVista>
  );
}

/** Lo que puede tardar en encogerse el sitio, por algo que sube desde abajo. */
const MIENTRAS_SE_COLOCA_MS = 600;

export interface PropsDesplazable {
  readonly children: ReactNode;
  readonly separacion?: keyof typeof espaciado;
  /** Para llevarlo a un sitio que no sea el principio. */
  readonly ref?: Ref<ScrollView>;
  /** Para volver a donde se estaba al cerrar lo que se abra desde aquí. */
  readonly sitio?: Sitio | undefined;
}

export function Desplazable({ children, separacion = 'md', ref, sitio }: PropsDesplazable) {
  const tema = useTema();
  const quieto = useMovimientoReducido();
  const { lateral, reservado, cabecera, tapadoArriba = 0 } = useHuecos();
  const conCabecera = cabecera !== undefined;
  const arriba = conCabecera ? 0 : tema.espaciado.ml;
  const cuerpo = useRef<ScrollView>(null);
  useImperativeHandle(ref, () => cuerpo.current as ScrollView);

  const alto = useRef(0);
  const bajado = useRef(0);
  const pedido = useRef<{ readonly marco: Marco; readonly en: number } | null>(null);
  const margen = tema.espaciado.md;
  const traerALaVista = useCallback(
    (marco: Marco): void => {
      const { y, height } = marco;
      if (pedido.current?.marco !== marco) pedido.current = { marco, en: Date.now() };
      // Lo de abajo lo tapa la barra de pestañas.
      const seVe = alto.current - reservado;
      // Si no cabe entero, manda el principio: es lo que dice qué se está mirando.
      const hasta = Math.min(y + height + margen - seVe, y - margen - tapadoArriba);
      if (hasta > bajado.current) cuerpo.current?.scrollTo({ y: hasta, animated: !quieto });
    },
    [reservado, tapadoArriba, margen, quieto],
  );

  const volver = useVolverAlSitio(
    sitio,
    (y) => cuerpo.current?.scrollTo({ y, animated: false }),
    reservado,
  );
  // El de ahora: quien lo llama lo hace al medirse, y no al pintarse.
  const abrirPor = useRef(volver.abrirPor);
  useEffect(() => {
    abrirPor.current = volver.abrirPor;
  });
  const alAbrirPor = useCallback((marco: Marco) => abrirPor.current(marco), []);

  return (
    <ContextoTraerALaVista value={traerALaVista}>
      <ContextoAbrirPor value={alAbrirPor}>
        <ScrollView
          ref={cuerpo}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          onLayout={({ nativeEvent }) => {
            alto.current = nativeEvent.layout.height;
            // Lo que se acaba de tocar abre algo abajo, y puede quedar justo detrás.
            if (pedido.current !== null && Date.now() - pedido.current.en < MIENTRAS_SE_COLOCA_MS) {
              traerALaVista(pedido.current.marco);
            }
            volver.alMedir(nativeEvent.layout.height);
          }}
          onContentSizeChange={(_ancho, total) => volver.alCrecer(total)}
          onScrollBeginDrag={volver.alArrastrar}
          onScroll={({ nativeEvent }) => {
            bajado.current = nativeEvent.contentOffset.y;
            volver.alMover(nativeEvent.contentOffset.y);
          }}
          scrollEventThrottle={64}
          // Sube hasta la cabecera: lo que se desplaza pasa por debajo de ella.
          style={{
            marginTop: -arriba,
            marginHorizontal: -lateral,
            marginBottom: -reservado,
          }}
          contentContainerStyle={{
            flexGrow: 1,
            gap: tema.espaciado[separacion],
            paddingHorizontal: lateral,
            paddingTop: arriba,
            paddingBottom: reservado + tema.espaciado.md,
          }}
        >
          {conCabecera ? (
            // Su hueco ya lo trae ella: el de entre lo demás se sumaría.
            <View style={{ marginBottom: -tema.espaciado[separacion] }}>
              <CabeceraQueSeVa />
            </View>
          ) : null}
          {children}
        </ScrollView>
      </ContextoAbrirPor>
    </ContextoTraerALaVista>
  );
}
