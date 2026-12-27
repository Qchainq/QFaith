// «Solo con wifi» no puede gastar datos por una duda ni por una respuesta tardía.
import { act, renderHook } from '@testing-library/react-native';
import * as Red from 'expo-network';

import { useHayWifi } from '../wifi';

const estado = (type: string) => ({ type }) as Red.NetworkState;
const quitar = jest.fn();
let avisar: (estado: Red.NetworkState) => void;

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(Red.addNetworkStateListener).mockImplementation((escucha) => {
    avisar = escucha;
    return { remove: quitar };
  });
});

const con = async (type: string) => {
  jest.mocked(Red.getNetworkStateAsync).mockResolvedValue(estado(type));
  const montado = renderHook(({ mirar }: { mirar: boolean }) => useHayWifi(mirar), {
    initialProps: { mirar: true },
  });
  await act(async () => undefined);
  return montado;
};

it.each([
  ['WIFI', true],
  ['ETHERNET', true],
  ['CELLULAR', false],
  // Lo que dice iOS con una VPN puesta.
  ['UNKNOWN', false],
  ['NONE', false],
])('con %s, %s', async (tipo, esperado) => {
  expect((await con(tipo)).result.current).toBe(esperado);
});

it('se entera de que llega y de que se va', async () => {
  const { result } = await con('CELLULAR');
  act(() => avisar(estado('WIFI')));
  expect(result.current).toBe(true);
  act(() => avisar(estado('CELLULAR')));
  expect(result.current).toBe(false);
});

it('lo que contesta tarde no pisa lo que ya cambió', async () => {
  let contestar: (estado: Red.NetworkState) => void = () => undefined;
  jest.mocked(Red.getNetworkStateAsync).mockReturnValue(
    new Promise((resolver) => {
      contestar = resolver;
    }),
  );
  const { result } = renderHook(() => useHayWifi(true));
  act(() => avisar(estado('CELLULAR')));
  await act(async () => contestar(estado('WIFI')));
  expect(result.current).toBe(false);
});

it('si el sistema no contesta, es que no', async () => {
  jest.mocked(Red.getNetworkStateAsync).mockRejectedValue(new Error('no disponible'));
  const { result } = renderHook(() => useHayWifi(true));
  await act(async () => undefined);
  expect(result.current).toBe(false);
});

it('sin pedirlo no se mira nada, y al dejar de pedirlo se deja de escuchar', async () => {
  const { result, rerender } = await con('WIFI');
  rerender({ mirar: false });
  expect(result.current).toBe(false);
  expect(quitar).toHaveBeenCalledTimes(1);

  jest.clearAllMocks();
  renderHook(() => useHayWifi(false));
  expect(Red.getNetworkStateAsync).not.toHaveBeenCalled();
  expect(Red.addNetworkStateListener).not.toHaveBeenCalled();
});
