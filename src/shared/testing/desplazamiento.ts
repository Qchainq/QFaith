// Mover lo que se desplaza en una pantalla. Aquí nada se mide ni se mueve solo: hay
// que decirle a la lista lo que en un teléfono le diría el sistema.
import { fireEvent, screen } from '@testing-library/react-native';
import { FlatList, ScrollView } from 'react-native';

const ALTO_DE_PANTALLA = 600;

export interface Desplazamiento {
  /** A dónde ha bajado sola, por orden. */
  readonly bajadas: number[];
  readonly mide: () => void;
  readonly crece: (total: number) => void;
  readonly coge: () => void;
  readonly pasa: (y: number) => void;
}

/** La lista de la pantalla abierta o, si no la hay, su cuerpo. */
export function loQueSeDesplaza(): Desplazamiento {
  const lista = screen.UNSAFE_queryAllByType(FlatList)[0];
  const cuerpo = lista ?? screen.UNSAFE_getByType(ScrollView);
  const bajadas: number[] = [];
  if (lista === undefined) {
    jest
      .spyOn(cuerpo.instance as { scrollTo: (a: { y: number }) => void }, 'scrollTo')
      .mockImplementation(({ y }) => void bajadas.push(y));
  } else {
    jest
      .spyOn(lista.instance as FlatList, 'scrollToOffset')
      .mockImplementation(({ offset }) => void bajadas.push(offset));
  }
  const nativo = (nativeEvent: object) => ({ nativeEvent });
  return {
    bajadas,
    mide: () => fireEvent(cuerpo, 'layout', nativo({ layout: { height: ALTO_DE_PANTALLA } })),
    crece: (total) => fireEvent(cuerpo, 'contentSizeChange', 320, total),
    coge: () => fireEvent(cuerpo, 'scrollBeginDrag', nativo({})),
    pasa: (y) =>
      fireEvent.scroll(
        cuerpo,
        nativo({
          contentOffset: { x: 0, y },
          contentSize: { width: 320, height: 5000 },
          layoutMeasurement: { width: 320, height: ALTO_DE_PANTALLA },
        }),
      ),
  };
}

/** Baja hasta ahí, como quien busca algo. */
export function bajarHasta(y: number): void {
  const { mide, crece, pasa } = loQueSeDesplaza();
  mide();
  crece(5000);
  pasa(y);
}

/** Por dónde se abre. */
export function seAbrePor(): number {
  const { mide, crece, bajadas } = loQueSeDesplaza();
  mide();
  crece(5000);
  return bajadas.at(-1) ?? 0;
}

/**
 * Dice dónde ha quedado un texto: a qué altura de su trozo, y a cuál el trozo. En ese
 * orden, que es en el que lo dice el sistema: primero lo de dentro.
 */
export function colocar(texto: string, altura: number, alturaDelTrozo?: number): void {
  const alturas = [altura, ...(alturaDelTrozo === undefined ? [] : [alturaDelTrozo])];
  for (let uno = screen.getByText(texto).parent; uno !== null; uno = uno.parent) {
    if (typeof uno.type !== 'string' || uno.props.onLayout === undefined) continue;
    const y = alturas.shift();
    if (y === undefined) return;
    fireEvent(uno, 'layout', { nativeEvent: { layout: { y, height: 20 } } });
  }
}
