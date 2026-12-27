// La barra de estado sigue al tema elegido, no al del teléfono: si no, la hora
// saldría en negro sobre negro.
import { act, render } from '@testing-library/react-native';

import { useEstadoApariencia } from '@shared/state/estadoApariencia';

import App from '../App';

const mockBarra = jest.fn();
jest.mock('../Arranque', () => ({ Arranque: () => null }));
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

it('es clara sobre oscuro y oscura sobre claro', () => {
  render(<App />);
  expect(mockBarra).toHaveBeenLastCalledWith('dark');
  act(() => useEstadoApariencia.getState().elegirTema('dark'));
  expect(mockBarra).toHaveBeenLastCalledWith('light');
});
