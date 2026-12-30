// Solo se deja de intentar cuando consta que no hay conexión: una duda no quita nada.
import { act, renderHook } from '@testing-library/react-native';
import * as Red from 'expo-network';

import { useSinConexion } from '../conexion';

let avisar: (estado: Red.NetworkState) => void;
beforeEach(() => {
  jest.mocked(Red.addNetworkStateListener).mockImplementation((escucha) => {
    avisar = escucha;
    return { remove: () => undefined } as ReturnType<typeof Red.addNetworkStateListener>;
  });
});
const con = async (estado: Red.NetworkState) => {
  jest.mocked(Red.getNetworkStateAsync).mockResolvedValue(estado);
  const montado = renderHook(() => useSinConexion());
  await act(async () => undefined);
  return montado.result;
};

it.each([
  ['sin red', { isConnected: false }, true],
  ['con red', { isConnected: true }, false],
  ['si el sistema no lo dice', {}, false],
  // Puede ser un portal que pide entrar, o que la comprobación del sistema esté cortada.
  ['con red que no llega a internet', { isConnected: true, isInternetReachable: false }, false],
])('%s', async (_cual, estado, esperado) => {
  expect((await con(estado)).current).toBe(esperado);
});

it('se entera de que se va y de que vuelve', async () => {
  const sin = await con({ isConnected: true });
  act(() => avisar({ isConnected: false }));
  expect(sin.current).toBe(true);
  act(() => avisar({ isConnected: true }));
  expect(sin.current).toBe(false);
});
