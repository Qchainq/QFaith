// Con la letra muy grande en un teléfono pequeño, los botones de abajo tapaban lo que se pierde
// y desde dónde llevárselo: se veía cómo borrar la cuenta y no qué pasaba al hacerlo.
import { fireEvent, screen, within } from '@testing-library/react-native';
import type { ComponentProps } from 'react';
import { ScrollView, useWindowDimensions } from 'react-native';

import es from '@shared/i18n/locales/es.json';
import { renderizar } from '@shared/testing/renderizar';

import { PantallaEliminarCuenta } from '../screens/PantallaEliminarCuenta';

jest.mock('react-native/Libraries/Utilities/useWindowDimensions');

const { eliminar } = es.perfil;
const PLAZO = /para cambiar de idea/;

type Estado = Partial<ComponentProps<typeof PantallaEliminarCuenta>>;

function montar(height: number, fontScale: number) {
  jest.mocked(useWindowDimensions).mockReturnValue({ width: 375, height, scale: 2, fontScale });
  const alPedirConfirmacion = jest.fn();
  const pantalla = (estado: Estado) => (
    <PantallaEliminarCuenta
      pendiente={null}
      confirmando={false}
      alPedirConfirmacion={alPedirConfirmacion}
      alConfirmar={jest.fn()}
      alCancelarConfirmacion={jest.fn()}
      alCancelarEliminacion={jest.fn()}
      alExportar={jest.fn()}
      alVolver={jest.fn()}
      {...estado}
    />
  );
  const { rerender } = renderizar(pantalla({}));
  const cuerpo = screen.UNSAFE_getByType(ScrollView);
  return {
    alPedirConfirmacion,
    loQueSeDesplaza: within(cuerpo),
    subir: jest.spyOn(cuerpo.instance as ScrollView, 'scrollTo').mockReturnValue(),
    pasaA: (estado: Estado) => rerender(pantalla(estado)),
  };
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

// Con letra grande se pide desde abajo del todo. Sin subir, no se veía ni que estaba pedida.
it('al pedirla y al cancelarla, sube a donde se dice lo que ha pasado', () => {
  const { subir, pasaA } = montar(568, 2);
  const pendiente = {
    id: 'solicitud-1',
    solicitadaEn: '2026-12-29T08:00:00Z',
    programadaPara: '2027-01-28T08:00:00Z',
  };

  pasaA({ confirmando: true });
  expect(subir).not.toHaveBeenCalled();

  pasaA({ pendiente });
  expect(subir).toHaveBeenLastCalledWith({ y: 0, animated: false });

  pasaA({ cancelada: true });
  expect(subir).toHaveBeenCalledTimes(2);
});
