// La rejilla con la que se elige un capítulo: que quepa en cualquier pantalla y
// con cualquier tamaño de letra, y que diga qué es cada número.
import { fireEvent, screen, within } from '@testing-library/react-native';
import { FlatList, useWindowDimensions } from 'react-native';

import { estiloPlano } from '@shared/testing/accesibilidad';
import { renderizar } from '@shared/testing/renderizar';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

import { Icono } from '../Icono';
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
  ['un teléfono pequeño', 320, 568, 1, 4],
  ['un teléfono', 390, 844, 1, 5],
  ['un teléfono con la letra al doble', 390, 844, 2, 3],
  ['la letra reducida, sin encoger las casillas', 390, 844, 0.8, 5],
  ['una tableta', 1024, 1366, 1, 10],
])('en %s, las que caben', (_, ancho, alto, letra, esperadas) => {
  enPantallaDe(ancho, alto, letra);
  renderizar(rejilla(150));

  expect(columnas()).toBe(esperadas);
});

it('la última fila se completa, para que sus números no se estiren', () => {
  const { rerender } = renderizar(rejilla(7));
  expect(casillas()).toBe(10);
  expect(screen.getAllByRole('button')).toHaveLength(7);

  rerender(rejilla(10));
  expect(casillas()).toBe(10);
});

it('solo los marcados llevan su marca', () => {
  const marcas = () => screen.UNSAFE_queryAllByType(Icono).map(({ props }) => props.nombre);
  const { rerender } = renderizar(rejilla(4));
  expect(marcas()).toEqual([]);

  rerender(
    <RejillaNumeros hasta={4} etiqueta={String} marcados={new Set([2, 4])} alElegir={alElegir} />,
  );

  expect(marcas()).toEqual(['memorial', 'memorial']);
  const segundo = within(screen.getByRole('button', { name: '2' }));
  expect(segundo.UNSAFE_queryAllByType(Icono)).toHaveLength(1);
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

  expect(estiloPlano(screen.getByRole('button').props.style)['minHeight']).toBeGreaterThanOrEqual(
    AREA_TACTIL_MINIMA,
  );
});
