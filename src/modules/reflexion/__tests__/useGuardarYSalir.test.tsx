import { act, renderHook } from '@testing-library/react-native';

import { useGuardarYSalir } from '../hooks/useGuardarYSalir';

// Entre saber que se ha guardado y dejar de estar en marcha hay un instante que las pruebas
// juntan y el teléfono no. Aquí se separa a mano.
const intento = { enMarcha: false };
jest.mock('@shared/errores/fallos', () => ({
  ...jest.requireActual<object>('@shared/errores/fallos'),
  useIntento: () => ({
    error: null,
    enMarcha: intento.enMarcha,
    intentar: (accion: () => Promise<void>) => {
      intento.enMarcha = true;
      return accion();
    },
  }),
}));

it('mientras sigue en marcha no se sale: la pantalla no dejaría, y se quedaría abierta', async () => {
  const alTerminar = jest.fn();
  const formulario = {
    valores: { texto: 'Pedir ayuda a tiempo' },
    sinGuardar: false,
    asentar: () => Promise.resolve(),
  };
  const { result, rerender } = renderHook(() =>
    useGuardarYSalir(formulario, () => Promise.resolve('entrada-1'), alTerminar),
  );
  await act(async () => result.current.guardar());
  expect(result.current.enMarcha).toBe(true);
  expect(alTerminar).not.toHaveBeenCalled();

  intento.enMarcha = false;
  rerender({});
  expect(alTerminar.mock.calls).toEqual([['entrada-1']]);
});
