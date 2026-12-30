// Un módulo que cambia de vista dentro de su pestaña: el gesto del iPhone para volver, y tocar
// otra vez la pestaña para ir a su portada.
import { NavigationContext } from '@react-navigation/native';
import { act, render } from '@testing-library/react-native';
import type { ComponentProps } from 'react';
import { PanResponder, Platform, View, type PanResponderGestureState } from 'react-native';

import { useGestoDeVolver } from '../gestoDeVolver';
import { useOtraVezLaPestana } from '../pestana';

type Navegacion = ComponentProps<typeof NavigationContext.Provider>['value'];
afterEach(() => jest.restoreAllMocks());

describe('volver deslizando desde el borde', () => {
  const montar = (volver: () => boolean, tipo: 'tab' | 'stack' = 'tab') => {
    const crear = jest.spyOn(PanResponder, 'create');
    function Modulo() {
      return <View testID="modulo" {...useGestoDeVolver(volver)} />;
    }
    const navegacion = { getState: () => ({ type: tipo }) } as unknown as Navegacion;
    const pantalla = render(
      <NavigationContext.Provider value={navegacion}>
        <Modulo />
      </NavigationContext.Provider>,
    );
    const gesto = crear.mock.calls[0]![0];
    const dedo = (cambio: Partial<PanResponderGestureState>) =>
      ({ numberActiveTouches: 1, dx: 0, dy: 0, moveX: 0, ...cambio }) as PanResponderGestureState;
    return {
      loCoge: (cambio: Partial<PanResponderGestureState>) =>
        gesto.onMoveShouldSetPanResponderCapture!({} as never, dedo(cambio)),
      suelta: (cambio: Partial<PanResponderGestureState>) =>
        gesto.onPanResponderRelease!({} as never, dedo(cambio)),
      escucha: pantalla.getByTestId('modulo').props.onMoveShouldSetResponderCapture !== undefined,
    };
  };

  it('solo si empieza en el borde y va de lado, con un dedo', () => {
    const { loCoge, escucha } = montar(() => true);
    expect(escucha).toBe(true);
    expect(loCoge({ moveX: 40, dx: 20 })).toBe(true);
    // Desde dentro es de lo que haya en la pantalla: un carrusel, un texto.
    expect(loCoge({ moveX: 200, dx: 20 })).toBe(false);
    // Hacia abajo es desplazarse.
    expect(loCoge({ moveX: 40, dx: 20, dy: 30 })).toBe(false);
    // Un toque que ha temblado.
    expect(loCoge({ moveX: 10, dx: 4 })).toBe(false);
    expect(loCoge({ moveX: 40, dx: 20, numberActiveTouches: 2 })).toBe(false);
  });

  it('si se llega lo bastante lejos se vuelve; si se arrepiente, no', () => {
    const volver = jest.fn(() => true);
    const { suelta } = montar(volver);
    suelta({ dx: 30 });
    expect(volver).not.toHaveBeenCalled();
    suelta({ dx: 120, dy: 10 });
    expect(volver).toHaveBeenCalledTimes(1);
  });

  it('en una pila lo hace el sistema, y en Android su botón', () => {
    expect(montar(() => true, 'stack').escucha).toBe(false);
    jest.restoreAllMocks();
    jest.replaceProperty(Platform, 'OS', 'android');
    expect(montar(() => true).escucha).toBe(false);
  });
});

describe('tocar otra vez la pestaña', () => {
  const montar = (enfocada: boolean) => {
    let tocar: () => void = () => undefined;
    const dejar = jest.fn();
    const alTocar = jest.fn();
    function Modulo() {
      useOtraVezLaPestana(alTocar);
      return null;
    }
    const navegacion = {
      isFocused: () => enfocada,
      addListener: (_que: string, avisar: () => void) => {
        tocar = avisar;
        return dejar;
      },
    } as unknown as Navegacion;
    const pantalla = render(
      <NavigationContext.Provider value={navegacion}>
        <Modulo />
      </NavigationContext.Provider>,
    );
    act(() => tocar());
    return { alTocar, dejar, ...pantalla };
  };

  it('avisa si ya se estaba en ella; si se llega de otra, se encuentra lo que se dejó', () => {
    expect(montar(true).alTocar).toHaveBeenCalledTimes(1);
    expect(montar(false).alTocar).not.toHaveBeenCalled();
  });

  it('al cerrarse deja de escuchar', () => {
    const { dejar, unmount } = montar(true);
    unmount();
    expect(dejar).toHaveBeenCalledTimes(1);
  });
});
