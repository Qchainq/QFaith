// Con la letra muy grande en un teléfono pequeño, los botones de abajo tapaban lo que se pierde
// y desde dónde llevárselo: se veía cómo borrar la cuenta y no qué pasaba al hacerlo.
import { fireEvent, screen, within } from '@testing-library/react-native';
import { ScrollView, useWindowDimensions } from 'react-native';

import es from '@shared/i18n/locales/es.json';
import { renderizar } from '@shared/testing/renderizar';

import { PantallaEliminarCuenta } from '../screens/PantallaEliminarCuenta';

jest.mock('react-native/Libraries/Utilities/useWindowDimensions');

const { eliminar } = es.perfil;
const PLAZO = /para cambiar de idea/;

function montar(height: number, fontScale: number) {
  jest.mocked(useWindowDimensions).mockReturnValue({ width: 375, height, scale: 2, fontScale });
  const alPedirConfirmacion = jest.fn();
  renderizar(
    <PantallaEliminarCuenta
      pendiente={null}
      confirmando={false}
      alPedirConfirmacion={alPedirConfirmacion}
      alConfirmar={jest.fn()}
      alCancelarConfirmacion={jest.fn()}
      alCancelarEliminacion={jest.fn()}
      alExportar={jest.fn()}
      alVolver={jest.fn()}
    />,
  );
  return { alPedirConfirmacion, loQueSeDesplaza: within(screen.UNSAFE_getByType(ScrollView)) };
}

it('donde caben, los dos botones se quedan abajo con el plazo', () => {
  const { loQueSeDesplaza } = montar(844, 1);

  expect(loQueSeDesplaza.queryByText(PLAZO)).toBeNull();
  expect(loQueSeDesplaza.queryByRole('button', { name: eliminar.solicitar })).toBeNull();
  expect(screen.getByRole('button', { name: eliminar.solicitar })).toBeTruthy();
});

it.each([
  ['568 de alto y la letra al doble', 568, 2],
  ['568 de alto y la letra a 1,5', 568, 1.5],
  ['667 de alto y la letra al doble', 667, 2],
])('con %s, solo «Conservar» se queda fijo', (_, alto, letra) => {
  const { alPedirConfirmacion, loQueSeDesplaza } = montar(alto, letra);

  expect(loQueSeDesplaza.getByText(PLAZO)).toBeTruthy();
  expect(loQueSeDesplaza.queryByRole('button', { name: eliminar.conservar })).toBeNull();
  expect(screen.getByRole('button', { name: eliminar.conservar })).toBeTruthy();

  fireEvent.press(loQueSeDesplaza.getByRole('button', { name: eliminar.solicitar }));
  expect(alPedirConfirmacion).toHaveBeenCalledTimes(1);
});
