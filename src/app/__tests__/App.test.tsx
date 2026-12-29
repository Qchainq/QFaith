// Las barras del sistema siguen al tema elegido, no al del teléfono: si no, la hora
// saldría en negro sobre negro, y los botones de Android, en blanco sobre blanco.
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import * as SplashScreen from 'expo-splash-screen';
import { View } from 'react-native';

import { useEstadoApariencia } from '@shared/state/estadoApariencia';

import App from '../App';

const mockBarra = jest.fn();
const mockBotones = jest.fn();
jest.mock('../Arranque', () => ({ Arranque: () => null }));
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

// Si se retira antes, se ve la ventana vacía; si no se retira, no se ve nada más.
it('la imagen de arranque espera a la primera pantalla, y entonces se retira', () => {
  expect(jest.requireMock('expo-splash-screen').imagen.espera).toBe(true);
  render(<App />);
  expect(SplashScreen.hide).not.toHaveBeenCalled();
  fireEvent(screen.UNSAFE_getByType(View), 'layout');
  expect(SplashScreen.hide).toHaveBeenCalledTimes(1);
});
