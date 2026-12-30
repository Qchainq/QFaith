// Pasar sin mirar: deslizando, o por dentro de lo que no cabe entero.
import { AccessibilityInfo, type GestureResponderEvent, type ScrollView } from 'react-native';
import { act, renderHook } from '@testing-library/react-native';
import { useState } from 'react';

import { fingirHoy } from '@shared/testing/fingirHoy';

import { usePasarPagina } from '../hooks/usePasarPagina';

const scrollTo = jest.fn();
const IDS = ['uno', 'dos', 'tres'];

beforeEach(() => {
  jest.clearAllMocks();
  fingirHoy('2027-01-10T16:00:00.000Z');
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

function delante() {
  const { result } = renderHook(() => {
    const [id, alPasar] = useState('uno');
    return { id, ...usePasarPagina({ ids: IDS, id, alPasar, ancho: 400, solape: 40 }) };
  });
  const enCual = () => result.current.id;
  /** Lo que se ve son 500 de alto. */
  const mide = (alto: number) =>
    act(() => {
      const { cuerpo } = result.current;
      cuerpo.ref({ scrollTo } as unknown as ScrollView);
      cuerpo.onLayout({ nativeEvent: { layout: { height: 500 } } });
      cuerpo.onContentSizeChange(400, alto);
    });
  const bajaCon = (y: number) =>
    act(() => result.current.cuerpo.onScroll({ nativeEvent: { contentOffset: { y } } }));
  const toca = (que: 'alante' | 'atras') => {
    jest.setSystemTime(Date.now() + 1000);
    act(() => result.current[que]());
  };
  return { result, enCual, mide, bajaCon, toca };
}

it('lo que no cabe pasa primero por dentro, y al volver se está donde se iba', () => {
  const { result, enCual, mide, toca } = delante();
  mide(900);
  expect(result.current.quedaDebajo).toBe(true);
  toca('alante');
  expect(enCual()).toBe('uno');
  expect(scrollTo).toHaveBeenLastCalledWith({ y: 400, animated: expect.any(Boolean) });
  expect(result.current.quedaDebajo).toBe(false);
  toca('alante');
  expect(enCual()).toBe('dos');
  mide(300);
  toca('atras');
  expect(enCual()).toBe('uno');
  // Lo que se tenía delante, y no el principio.
  mide(900);
  expect(scrollTo).toHaveBeenLastCalledWith({ y: 400, animated: false });
});

it('el margen de abajo no es algo por leer', () => {
  const { result, enCual, mide, toca } = delante();
  mide(520);
  expect(result.current.quedaDebajo).toBe(false);
  toca('alante');
  expect(enCual()).toBe('dos');
});

it('bajando con el dedo se llega igual al final', () => {
  const { result, enCual, mide, bajaCon, toca } = delante();
  mide(900);
  bajaCon(400);
  expect(result.current.quedaDebajo).toBe(false);
  toca('alante');
  expect(enCual()).toBe('dos');
});

it('con lector de pantalla, pasar es pasar: ya se ha oído entera', async () => {
  jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockResolvedValue(true);
  const { enCual, mide, toca } = delante();
  await act(async () => undefined);
  mide(900);
  toca('alante');
  expect(enCual()).toBe('dos');
});

it('en la primera, si se ha bajado, «atrás» sube; arriba del todo ya no hay a dónde', () => {
  const { result, enCual, mide, toca } = delante();
  mide(900);
  expect(result.current.quedaEncima).toBe(false);
  toca('alante');
  expect(result.current.quedaEncima).toBe(true);
  toca('atras');
  expect(enCual()).toBe('uno');
  expect(scrollTo).toHaveBeenLastCalledWith({ y: 0, animated: expect.any(Boolean) });
  expect(result.current.quedaEncima).toBe(false);
});

it('con lector de pantalla y sin otra a la que ir, el botón también hace algo', async () => {
  jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockResolvedValue(true);
  const { enCual, mide, bajaCon, toca } = delante();
  await act(async () => undefined);
  mide(900);
  bajaCon(400);
  toca('atras');
  expect(enCual()).toBe('uno');
  expect(scrollTo).toHaveBeenLastCalledWith({ y: 0, animated: expect.any(Boolean) });
});

it('del índice se va al principio, también de la que se tiene delante', () => {
  const { result, enCual, mide, bajaCon } = delante();
  mide(900);
  bajaCon(200);
  act(() => result.current.irA('uno'));
  expect(scrollTo).toHaveBeenLastCalledWith({ y: 0, animated: false });
  act(() => result.current.irA('tres'));
  expect(enCual()).toBe('tres');
});

describe('deslizando', () => {
  /** El dedo, de un sitio a otro. */
  const desliza = (de: ReturnType<typeof delante>, dx: number, dy = 0): boolean => {
    jest.setSystemTime(Date.now() + 1000);
    const dedo = (x: number, y: number, cuando: number) => {
      const toque = {
        touchActive: true,
        startPageX: 200,
        startPageY: 300,
        startTimeStamp: 1,
        currentPageX: x,
        currentPageY: y,
        currentTimeStamp: cuando,
        previousPageX: 200,
        previousPageY: 300,
        previousTimeStamp: 1,
      };
      return {
        nativeEvent: { touches: [{}], pageX: x, pageY: y },
        touchHistory: {
          touchBank: [toque],
          numberActiveTouches: 1,
          indexOfSingleActiveTouch: 0,
          mostRecentTimeStamp: cuando,
        },
      } as unknown as GestureResponderEvent;
    };
    const { gestos } = de.result.current;
    act(() => void gestos.onStartShouldSetResponderCapture?.(dedo(200, 300, 1)));
    let esSuyo = false;
    act(
      () =>
        void (esSuyo =
          gestos.onMoveShouldSetResponderCapture?.(dedo(200 + dx, 300 + dy, 2)) === true),
    );
    if (!esSuyo) return false;
    act(() => {
      gestos.onResponderGrant?.(dedo(200 + dx, 300 + dy, 2));
      gestos.onResponderMove?.(dedo(200 + dx * 2, 300 + dy, 3));
      gestos.onResponderRelease?.(dedo(200 + dx * 2, 300 + dy, 3));
    });
    return true;
  };

  it('hacia la izquierda se sigue, y hacia la derecha se vuelve', () => {
    const de = delante();
    de.mide(300);
    expect(desliza(de, -60)).toBe(true);
    expect(de.enCual()).toBe('dos');
    de.mide(300);
    expect(desliza(de, 60)).toBe(true);
    expect(de.enCual()).toBe('uno');
  });

  it('bajar por el texto un poco torcido no pasa de parte', () => {
    const de = delante();
    de.mide(900);
    expect(desliza(de, 40, 90)).toBe(false);
    expect(desliza(de, 10)).toBe(false);
    expect(de.enCual()).toBe('uno');
  });
});
