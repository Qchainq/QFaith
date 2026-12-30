// Lista del Design System: separación, márgenes y qué se ve cuando está vacía.
import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  type ReactNode,
  type Ref,
} from 'react';
import { FlatList, View, type FlatListProps } from 'react-native';

import { CabeceraQueSeVa } from '@shared/components/CabeceraQueSeVa';
import { useHuecos } from '@shared/components/huecos';
import { useVolverAlSitio, type Sitio } from '@shared/components/sitio';
import { useTema } from '@shared/theme/ProveedorTema';
import type { espaciado } from '@shared/theme/tokens';

/** Fotogramas que se espera a que se mida lo último: un tercio de segundo. */
const MAXIMO_INTENTOS = 20;

export interface PropsLista<T> extends Omit<
  FlatListProps<T>,
  | 'style'
  | 'contentContainerStyle'
  | 'ItemSeparatorComponent'
  | 'onContentSizeChange'
  | 'onLayout'
  | 'onScroll'
  | 'onScrollBeginDrag'
  | 'onScrollToIndexFailed'
  | 'ListHeaderComponent'
> {
  /** Lo que va encima de la primera, y sube con ella. */
  readonly alPrincipio?: ReactNode;
  readonly separacion?: keyof typeof espaciado;
  /** Falso cuando debajo hay algo fijo, como el campo de una conversación. */
  readonly hastaAbajo?: boolean;
  /**
   * En una conversación, qué se ve sin tener que buscarlo: el principio de lo
   * `ultimo` que se ha dicho, o el `final`, con lo que haya debajo.
   *
   * No es lo mismo: bajar siempre al final dejaba fuera de la vista las primeras
   * líneas de una respuesta larga, y en una crisis son las que dicen qué hacer.
   */
  readonly sigue?: 'ultimo' | 'final';
  /** Para volver a donde se estaba al cerrar lo que se abra desde ella. */
  readonly sitio?: Sitio | undefined;
  /** Para llevarla a un sitio. */
  readonly ref?: Ref<FlatList<T>>;
  /**
   * La línea por la que se abre de nuevas, si desde arriba no se ve. Todas miden lo mismo, y
   * así se sabe dónde está sin haberla pintado. Con varias por línea, se cuentan las líneas.
   */
  readonly abrirPor?: { readonly linea: number; readonly alto: number } | undefined;
}

/** Las que caben en la pantalla más alta, contadas desde la de en medio. */
const LINEAS_ALREDEDOR = 12;
const LINEAS_DE_SIEMPRE = 10;

export function Lista<T>({
  separacion = 'md',
  hastaAbajo = true,
  sigue,
  sitio,
  alPrincipio,
  ref,
  abrirPor,
  ...resto
}: PropsLista<T>) {
  const lista = useRef<FlatList<T>>(null);
  useImperativeHandle(ref, () => lista.current as FlatList<T>);
  const tema = useTema();
  const { lateral, reservado, cabecera } = useHuecos();
  const conCabecera = cabecera !== undefined;
  const hayPrincipio = alPrincipio !== undefined && alPrincipio !== null;
  const arriba = conCabecera ? 0 : tema.espaciado.ml;
  const debajo = hastaAbajo ? reservado : 0;
  const cuantos = resto.data?.length ?? 0;

  // En cuanto la persona la mueve, se queda donde la deje. Hasta que haya algo
  // nuevo que enseñar.
  const movida = useRef(false);
  const intentos = useRef(0);
  const espera = useRef<number | undefined>(undefined);
  useEffect(() => {
    movida.current = false;
    intentos.current = 0;
    return () => cancelAnimationFrame(espera.current ?? 0);
  }, [sigue, cuantos]);

  const alFinal = (): void => lista.current?.scrollToEnd({ animated: false });
  const seguir = (): void => {
    if (sigue === undefined || cuantos === 0 || movida.current) return;
    if (sigue === 'final') alFinal();
    else {
      lista.current?.scrollToIndex({
        index: cuantos - 1,
        animated: false,
        // Que no quede pegado a la cabecera.
        viewOffset: arriba,
      });
    }
  };

  const volver = useVolverAlSitio(
    sitio,
    (y) => lista.current?.scrollToOffset({ offset: y, animated: false }),
    debajo,
  );

  const hueco = tema.espaciado[separacion];
  // Sin nada encima también se mide: es donde empieza la primera línea.
  const trasElPrincipio = hayPrincipio ? hueco : 0;
  const alSaberDondeEmpieza = (principio: number): void => {
    if (abrirPor === undefined) return;
    const { linea, alto } = abrirPor;
    volver.abrirPor({ y: principio + linea * (alto + hueco), height: alto });
  };
  // Siempre el mismo: con uno nuevo cada vez que se pinta, se quitarían y se volverían a
  // poner todos, y eso se nota al escribir dentro de una lista larga.
  const Separador = useCallback(() => <View style={{ height: hueco }} />, [hueco]);

  return (
    <FlatList
      ref={lista}
      onLayout={({ nativeEvent }) => volver.alMedir(nativeEvent.layout.height)}
      onContentSizeChange={(_ancho, total) => {
        seguir();
        volver.alCrecer(total);
      }}
      onScroll={({ nativeEvent }) => volver.alMover(nativeEvent.contentOffset.y)}
      // Lo último aún no se ha medido. Se baja, para que se pinte, y se vuelve a
      // probar enseguida: que crezca la lista y que se mida lo nuevo son dos
      // avisos distintos, y pueden llegar en ese orden.
      onScrollToIndexFailed={() => {
        alFinal();
        intentos.current += 1;
        if (intentos.current <= MAXIMO_INTENTOS) espera.current = requestAnimationFrame(seguir);
      }}
      onScrollBeginDrag={() => {
        movida.current = true;
        volver.alArrastrar();
      }}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      // Hasta la que se busca, de una vez: por tandas se vería bajar.
      initialNumToRender={
        abrirPor === undefined ? LINEAS_DE_SIEMPRE : abrirPor.linea + LINEAS_ALREDEDOR
      }
      {...resto}
      ListHeaderComponent={
        conCabecera || hayPrincipio || abrirPor !== undefined ? (
          <>
            <CabeceraQueSeVa />
            {hayPrincipio || abrirPor !== undefined ? (
              <View
                style={{ marginBottom: trasElPrincipio }}
                onLayout={({ nativeEvent: { layout } }) =>
                  alSaberDondeEmpieza(arriba + layout.y + layout.height + trasElPrincipio)
                }
              >
                {alPrincipio}
              </View>
            ) : null}
          </>
        ) : null
      }
      // Sube hasta la cabecera: lo que se desplaza pasa por debajo de ella.
      style={{ marginTop: -arriba, marginHorizontal: -lateral, marginBottom: -debajo }}
      contentContainerStyle={{
        // Que lo vacío pueda ocupar la pantalla y quedar en su centro.
        flexGrow: 1,
        paddingHorizontal: lateral,
        paddingTop: arriba,
        paddingBottom: debajo + tema.espaciado.md,
      }}
      ItemSeparatorComponent={Separador}
    />
  );
}
