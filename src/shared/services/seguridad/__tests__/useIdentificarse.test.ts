// Cuándo se le pide a alguien que se identifique sin que pulse nada.
import { act, renderHook } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';

import { useIdentificarse } from '../useIdentificarse';

const oyentes = new Set<(estado: AppStateStatus) => void>();
const emitir = (...estados: AppStateStatus[]) =>
  act(async () => estados.forEach((estado) => oyentes.forEach((oyente) => oyente(estado))));

beforeEach(() => {
  oyentes.clear();
  jest.mocked(AppState.addEventListener).mockImplementation((_tipo, oyente) => {
    oyentes.add(oyente);
    return { remove: () => oyentes.delete(oyente) };
  });
});
const { currentState } = AppState;
afterEach(() => {
  Object.assign(AppState, { currentState });
  jest.restoreAllMocks();
});

it('al aparecer se pide cuando la aplicación está delante, y una sola vez', async () => {
  Object.assign(AppState, { currentState: 'background' });
  const identificar = jest.fn(async () => false);
  renderHook(() => useIdentificarse(identificar, { alAparecer: true }));
  expect(identificar).not.toHaveBeenCalled();

  // El propio diálogo del sistema saca a la aplicación de primer plano. Si cada vuelta lo
  // pidiera otra vez, cancelarlo sería imposible.
  await emitir('active', 'inactive', 'active');
  expect(identificar).toHaveBeenCalledTimes(1);
});

it('si no se dice, espera a que se pulse', async () => {
  Object.assign(AppState, { currentState: 'active' });
  const identificar = jest.fn(async () => true);
  const { result } = renderHook(() => useIdentificarse(identificar));
  await emitir('background', 'active');
  expect(identificar).not.toHaveBeenCalled();

  await act(() => result.current.intentar());
  expect(identificar).toHaveBeenCalledTimes(1);
  expect(result.current.claveError).toBeNull();
});
