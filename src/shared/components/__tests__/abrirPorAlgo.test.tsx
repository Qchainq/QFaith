// Una pantalla larga que se abre por lo que se busca: colocada en ello si desde arriba no se
// ve, y una sola vez.
import { fireEvent, screen } from '@testing-library/react-native';
import { ScrollView, Text, View } from 'react-native';

import { renderizar } from '@shared/testing/renderizar';

import { Desplazable, useAbrirPor } from '../Desplazable';
import { SIN_ABRIR } from '../sitio';

function UnaParte() {
  const { alColocarParte, alColocarLinea } = useAbrirPor();
  return (
    <View testID="parte" onLayout={alColocarParte}>
      <View testID="linea" onLayout={alColocarLinea}>
        <Text>La que se busca</Text>
      </View>
    </View>
  );
}

const ALTO = 600;
const nativo = (layout: object) => ({ nativeEvent: { layout } });
const colocar = (cual: 'parte' | 'linea', y: number) =>
  fireEvent(screen.getByTestId(cual), 'layout', nativo({ y, height: 50 }));

function abrir(sitio: { current: number }) {
  renderizar(
    <Desplazable sitio={sitio}>
      <UnaParte />
    </Desplazable>,
  );
  const cuerpo = screen.UNSAFE_getByType(ScrollView);
  const bajadas: number[] = [];
  jest
    .spyOn(cuerpo.instance as ScrollView, 'scrollTo')
    .mockImplementation((a) => void bajadas.push((a as { y: number }).y));
  return {
    bajadas,
    mide: () => fireEvent(cuerpo, 'layout', nativo({ height: ALTO })),
    crece: (total: number) => fireEvent(cuerpo, 'contentSizeChange', 320, total),
    coge: () => fireEvent(cuerpo, 'scrollBeginDrag', { nativeEvent: {} }),
  };
}

it('queda en medio, en el orden en que lo diga el sistema', () => {
  for (const orden of [
    ['parte', 'linea'],
    ['linea', 'parte'],
  ] as const) {
    const sitio = { current: SIN_ABRIR };
    const { bajadas, mide, crece } = abrir(sitio);
    for (const cual of orden) colocar(cual, cual === 'parte' ? 1_000 : 200);
    mide();
    crece(3_000);
    // Mil doscientos, y la mitad de lo que sobra por encima.
    expect(bajadas).toEqual([1_200 - (ALTO - 50) / 2]);
    expect(sitio.current).toBe(925);
    screen.unmount();
  }
});

it('si ya se ve desde arriba, no se mueve', () => {
  const { bajadas, mide, crece } = abrir({ current: SIN_ABRIR });
  colocar('parte', 100);
  colocar('linea', 60);
  mide();
  crece(3_000);
  expect(bajadas).toEqual([]);
});

it('lo último no llega a quedar en medio: se baja hasta el final', () => {
  const { bajadas, mide, crece } = abrir({ current: SIN_ABRIR });
  colocar('parte', 1_900);
  colocar('linea', 0);
  mide();
  crece(2_000);
  expect(bajadas).toEqual([2_000 - ALTO]);
});

it('quien ya la dejó en un sitio la encuentra ahí, aunque fuera arriba del todo', () => {
  for (const donde of [0, 300]) {
    const { bajadas, mide, crece } = abrir({ current: donde });
    colocar('parte', 1_000);
    colocar('linea', 200);
    mide();
    crece(3_000);
    expect(bajadas).toEqual(donde === 0 ? [] : [donde]);
    screen.unmount();
  }
});

it('si la persona la coge antes, manda ella', () => {
  const { bajadas, mide, crece, coge } = abrir({ current: SIN_ABRIR });
  mide();
  crece(3_000);
  coge();
  colocar('parte', 1_000);
  colocar('linea', 200);
  expect(bajadas).toEqual([]);
});
