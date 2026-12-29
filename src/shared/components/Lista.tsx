// Lista del Design System: separación, márgenes y qué se ve cuando está vacía.
import { useEffect, useRef, type ReactNode } from 'react';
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
}

export function Lista<T>({
  separacion = 'md',
  hastaAbajo = true,
  sigue,
  sitio,
  alPrincipio,
  ...resto
}: PropsLista<T>) {
  const lista = useRef<FlatList<T>>(null);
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

  const volver = useVolverAlSitio(sitio, (y) =>
    lista.current?.scrollToOffset({ offset: y, animated: false }),
  );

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
      {...resto}
      ListHeaderComponent={
        conCabecera || hayPrincipio ? (
          <>
            <CabeceraQueSeVa />
            {hayPrincipio ? (
              <View style={{ marginBottom: tema.espaciado[separacion] }}>{alPrincipio}</View>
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
      ItemSeparatorComponent={() => <View style={{ height: tema.espaciado[separacion] }} />}
    />
  );
}
