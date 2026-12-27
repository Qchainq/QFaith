// «Reducir movimiento» del teléfono (Documento 3).
import { act, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo, Text } from 'react-native';

import { useMovimientoReducido } from '../useMovimientoReducido';

function Sonda({ nombre }: { readonly nombre: string }) {
  return <Text>{`${nombre}: ${useMovimientoReducido() ? 'quieto' : 'anima'}`}</Text>;
}

it('se respeta desde el principio y cuando cambia, y se escucha una sola vez', async () => {
  let cambiar: (valor: boolean) => void = () => undefined;
  const escuchar = jest.spyOn(AccessibilityInfo, 'addEventListener').mockImplementation(((
    _evento: string,
    avisar: (valor: boolean) => void,
  ) => {
    cambiar = avisar;
    return { remove: () => undefined };
  }) as unknown as typeof AccessibilityInfo.addEventListener);
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);

  render(
    <>
      <Sonda nombre="uno" />
      <Sonda nombre="otro" />
    </>,
  );
  expect(await screen.findByText('uno: quieto')).toBeTruthy();
  expect(screen.getByText('otro: quieto')).toBeTruthy();
  expect(escuchar).toHaveBeenCalledTimes(1);

  act(() => cambiar(false));
  expect(screen.getByText('uno: anima')).toBeTruthy();
  expect(screen.getByText('otro: anima')).toBeTruthy();
});
