// La rejilla con la que se elige un capítulo: que quepa en cualquier pantalla y
// con cualquier tamaño de letra, y que diga qué es cada número.
import { fireEvent, screen } from '@testing-library/react-native';
import { FlatList, useWindowDimensions, type ViewStyle } from 'react-native';

import { estiloPlano } from '@shared/testing/accesibilidad';
import { renderizar } from '@shared/testing/renderizar';
import { AREA_TACTIL_MINIMA, coloresClaro } from '@shared/theme/tokens';

import { RejillaNumeros } from '../RejillaNumeros';

jest.mock('react-native/Libraries/Utilities/useWindowDimensions');
const enPantallaDe = (width: number, height: number, fontScale = 1): void =>
  void jest.mocked(useWindowDimensions).mockReturnValue({ width, height, fontScale, scale: 2 });

const alElegir = jest.fn();
const rejilla = (hasta: number) => (
  <RejillaNumeros hasta={hasta} etiqueta={(n) => `Capítulo ${n}`} alElegir={alElegir} />
);
const columnas = (): number => screen.UNSAFE_getByType(FlatList).props.numColumns;
const casillas = (): number => screen.UNSAFE_getByType(FlatList).props.data.length;

const casilla = (cual: string): ViewStyle =>
  screen
    .getByRole('button', { name: cual })
    .findAll(({ props }) => props.style !== undefined)
    .map(({ props }) => estiloPlano(props.style) as ViewStyle)
    .find(({ backgroundColor }) => backgroundColor !== undefined) ?? {};

beforeEach(() => {
  alElegir.mockClear();
  enPantallaDe(390, 844);
});

it('se elige el que se toca, y cada uno dice qué es', () => {
  renderizar(rejilla(4));

  expect(screen.getAllByRole('button').map((uno) => uno.props.accessibilityLabel)).toEqual([
    'Capítulo 1',
    'Capítulo 2',
    'Capítulo 3',
    'Capítulo 4',
  ]);
  fireEvent.press(screen.getByRole('button', { name: 'Capítulo 3' }));

  expect(alElegir.mock.calls).toEqual([[3]]);
});

it.each([
  ['un teléfono pequeño', 320, 568, 1, 5],
  ['un teléfono', 390, 844, 1, 5],
  ['otro algo más ancho', 393, 852, 1, 5],
  ['el más ancho', 440, 956, 1, 5],
  ['un teléfono con la letra al doble', 390, 844, 2, 4],
  ['el pequeño con la letra al doble', 320, 568, 2, 3],
  ['la letra reducida, sin encoger las casillas', 390, 844, 0.8, 5],
  ['una tableta', 1024, 1366, 1, 10],
])('en %s, las que caben', (_, ancho, alto, letra, esperadas) => {
  enPantallaDe(ancho, alto, letra);
  renderizar(rejilla(150));

  expect(columnas()).toBe(esperadas);
});

it('con la letra grande solo hay menos columnas si los números no caben', () => {
  enPantallaDe(320, 568, 1.6);
  const { rerender } = renderizar(rejilla(66));
  expect(columnas()).toBe(5);

  rerender(rejilla(150));
  expect(columnas()).toBe(4);
});

it('la última fila se completa, para que sus números no se estiren', () => {
  const { rerender } = renderizar(rejilla(7));
  expect(casillas()).toBe(10);
  expect(screen.getAllByRole('button')).toHaveLength(7);

  rerender(rejilla(10));
  expect(casillas()).toBe(10);
});

it('los hechos van de un color, en el que se está de otro, y eso lo dice', () => {
  renderizar(
    <RejillaNumeros
      hasta={4}
      etiqueta={String}
      hechos={new Set([2, 3])}
      actual={3}
      alElegir={alElegir}
    />,
  );
  const { tintes, fondoElevado } = coloresClaro;
  expect(['1', '2', '3', '4'].map((cual) => casilla(cual).backgroundColor)).toEqual([
    fondoElevado,
    tintes.acento.fondo,
    // Aunque ya esté hecho: es por donde se va.
    tintes.dorado.fondo,
    fondoElevado,
  ]);
  expect(
    screen.getAllByRole('button').map(({ props }) => props.accessibilityState.selected),
  ).toEqual([false, false, true, false]);
});

describe('en el que se está', () => {
  const abrirPor = (actual: number, sitio?: { current: number }) => {
    const bajar = jest
      .spyOn(FlatList.prototype, 'scrollToOffset')
      .mockImplementation(() => undefined);
    renderizar(
      <RejillaNumeros
        hasta={150}
        etiqueta={String}
        actual={actual}
        sitio={sitio}
        alElegir={alElegir}
      />,
    );
    const lista = screen.UNSAFE_getByType(FlatList);
    // Lo de encima de la primera fila: lo que lo envuelve, y lo que se mide.
    const [, encima] = lista.findAll(
      ({ type, props }) => type === ('View' as never) && props.onLayout !== undefined,
    );
    fireEvent(encima!, 'layout', { nativeEvent: { layout: { y: 0, height: 0 } } });
    fireEvent(lista, 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 600 } },
    });
    lista.props.onContentSizeChange(390, 1_680);
    return bajar.mock.calls.map(([{ offset }]) => offset);
  };
  afterEach(() => jest.restoreAllMocks());

  it('se abre con él a la vista, y por el medio', () => {
    const [y] = abrirPor(119);
    // Va en la fila veinticuatro, y cada una ocupa algo más de cincuenta.
    expect(y).toBeGreaterThan(23 * 50 - 600);
    expect(y).toBeLessThan(23 * 60);
  });

  it('si ya se ve desde arriba no se mueve, y si se vuelve, manda por donde se iba', () => {
    expect(abrirPor(3)).toEqual([]);
    screen.unmount();
    expect(abrirPor(119, { current: 200 })).toEqual([200]);
  });
});

it('girar el teléfono la rehace', () => {
  const { rerender } = renderizar(rejilla(20));
  enPantallaDe(844, 390);

  rerender(rejilla(20));

  expect(columnas()).toBe(10);
  expect(screen.getAllByRole('button')).toHaveLength(20);
});

it('cada número se puede tocar sin apuntar', () => {
  renderizar(rejilla(1));

  expect(casilla('Capítulo 1').height).toBeGreaterThanOrEqual(AREA_TACTIL_MINIMA);
});
