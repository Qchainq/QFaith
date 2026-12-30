// Las barras del sistema siguen al tema elegido, no al del teléfono: si no, la hora
// saldría en negro sobre negro, y los botones de Android, en blanco sobre blanco.
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import * as SplashScreen from 'expo-splash-screen';
import { Platform, StyleSheet, View } from 'react-native';

import es from '@shared/i18n/locales/es.json';
import { useEstadoApariencia } from '@shared/state/estadoApariencia';
import { coloresClaro, coloresOscuro } from '@shared/theme/tokens';

import App from '../App';

const mockBarra = jest.fn();
const mockBotones = jest.fn();
const mockAndroid11 = jest.fn(async (_oscura: boolean) => undefined);
jest.mock('expo', () => ({
  requireOptionalNativeModule: (nombre: string) =>
    nombre === 'BarraDeArriba' ? { ponerOscura: mockAndroid11 } : null,
}));
const mockArranque = jest.fn(() => null);
jest.mock('../Arranque', () => ({ Arranque: () => mockArranque() }));
// Se pide al cargar el archivo, antes de cualquier prueba: hay que apuntarlo aparte.
jest.mock('expo-splash-screen', () => {
  const imagen = { espera: false };
  return {
    imagen,
    preventAutoHideAsync: async () => void (imagen.espera = true),
    hide: jest.fn(),
  };
});
// El de verdad no pinta nada hasta que un teléfono le dice sus márgenes.
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaProvider: ({ children }: { children: React.ReactNode }) => children,
  useSafeAreaInsets: () => ({ top: 47, left: 0, right: 0, bottom: 34 }),
}));
jest.mock('expo-status-bar', () => ({
  StatusBar: ({ style }: { style: string }) => {
    mockBarra(style);
    return null;
  },
}));

jest.mock('expo-navigation-bar', () => ({
  NavigationBar: ({ style }: { style: string }) => {
    mockBotones(style);
    return null;
  },
}));

it('se leen sobre claro y sobre oscuro', () => {
  render(<App />);
  expect(mockBarra).toHaveBeenLastCalledWith('dark');
  expect(mockBotones).toHaveBeenLastCalledWith('dark');
  act(() => useEstadoApariencia.getState().elegirTema('dark'));
  expect(mockBarra).toHaveBeenLastCalledWith('light');
  expect(mockBotones).toHaveBeenLastCalledWith('light');
});

// Android 11 deja de atender a `StatusBar` en cuanto se toca la barra de abajo.
it('en Android 11, y solo ahí, la de arriba se pide también por la otra vía', () => {
  const enVersion = (version: number) => {
    jest.replaceProperty(Platform, 'OS', 'android');
    jest.spyOn(Platform, 'Version', 'get').mockReturnValue(version as never);
  };
  enVersion(31);
  render(<App />).unmount();
  expect(mockAndroid11).not.toHaveBeenCalled();

  enVersion(30);
  render(<App />);
  act(() => useEstadoApariencia.getState().elegirTema('light'));
  expect(mockAndroid11).toHaveBeenLastCalledWith(true);
  act(() => useEstadoApariencia.getState().elegirTema('dark'));
  expect(mockAndroid11).toHaveBeenLastCalledWith(false);
  jest.restoreAllMocks();
});

// Si se retira antes, se ve la ventana vacía; si no se retira, no se ve nada más.
it('la imagen de arranque espera a la primera pantalla, y entonces se retira', () => {
  expect(jest.requireMock('expo-splash-screen').imagen.espera).toBe(true);
  render(<App />);
  expect(SplashScreen.hide).not.toHaveBeenCalled();
  fireEvent(screen.UNSAFE_getByType(View), 'layout');
  expect(SplashScreen.hide).toHaveBeenCalledTimes(1);
});

// La imagen de arranque tapa todo lo demás. Si se quedara, nadie vería que algo ha fallado.
it('si falla lo primero que se dibuja, se retira igual y se ve cómo seguir', () => {
  jest.spyOn(console, 'error').mockImplementation(() => undefined);
  mockArranque.mockImplementation(() => {
    throw new Error('no se dibuja');
  });
  jest.mocked(SplashScreen.hide).mockClear();

  render(<App />);
  fireEvent(screen.UNSAFE_getAllByType(View)[0]!, 'layout');

  expect(SplashScreen.hide).toHaveBeenCalledTimes(1);
  expect(screen.getByText(es.rescate.titulo)).toBeTruthy();
  mockArranque.mockReturnValue(null);
  fireEvent.press(screen.getByRole('button', { name: es.rescate.abrir }));
  expect(screen.queryByText(es.rescate.titulo)).toBeNull();
  jest.restoreAllMocks();
});

// Entre una pantalla y la siguiente se ve lo de detrás: sin color, un fogonazo blanco.
it('detrás de las pantallas está el fondo del tema, claro u oscuro', () => {
  render(<App />);
  const fondo = (): unknown =>
    StyleSheet.flatten(screen.UNSAFE_getByType(View).props.style).backgroundColor;
  act(() => useEstadoApariencia.getState().elegirTema('light'));
  expect(fondo()).toBe(coloresClaro.fondo);
  act(() => useEstadoApariencia.getState().elegirTema('dark'));
  expect(fondo()).toBe(coloresOscuro.fondo);
});
