// Qué se sabe de Google y de Apple sin preguntarle a nadie.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { useHayPuertas, usePuertas } from '../usePuertas';

const mockPuerta = { abiertas: jest.fn(), seVinoPorUna: jest.fn() };
jest.mock('../../use-cases/entrarPorPuerta', () => ({
  puertasAbiertas: () => mockPuerta.abiertas(),
  seVinoPorUna: () => mockPuerta.seVinoPorUna(),
}));

let cliente: QueryClient;
const wrapper = ({ children }: { readonly children: ReactNode }) => (
  <QueryClientProvider client={cliente}>{children}</QueryClientProvider>
);
const montar = async <T,>(hook: () => T) => {
  const { result } = renderHook(hook, { wrapper });
  await act(async () => undefined);
  return result;
};

beforeEach(() => {
  cliente = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  mockPuerta.abiertas.mockReset().mockResolvedValue(['google']);
  mockPuerta.seVinoPorUna.mockReset().mockResolvedValue(false);
});
afterEach(() => cliente.clear());

describe('si hay alguna', () => {
  it('sin saberlo, no; y no se pregunta para saberlo', async () => {
    expect((await montar(useHayPuertas)).current).toBe(false);
    expect(mockPuerta.abiertas).not.toHaveBeenCalled();
  });

  it('sí, si ya se preguntó en la pantalla de entrar', async () => {
    const { current: deEntrada } = await montar(() => usePuertas(true));
    expect(deEntrada).toEqual([]);

    const hay = await montar(useHayPuertas);
    await waitFor(() => expect(hay.current).toBe(true));
    expect(mockPuerta.abiertas).toHaveBeenCalledTimes(1);
  });

  it('no, si se preguntó y no había ninguna', async () => {
    mockPuerta.abiertas.mockResolvedValue([]);
    await montar(() => usePuertas(true));

    expect((await montar(useHayPuertas)).current).toBe(false);
  });

  it('sí para quien vino por una, aunque la aplicación se acabe de abrir', async () => {
    mockPuerta.seVinoPorUna.mockResolvedValue(true);

    const hay = await montar(useHayPuertas);
    await waitFor(() => expect(hay.current).toBe(true));
    expect(mockPuerta.abiertas).not.toHaveBeenCalled();
  });
});
