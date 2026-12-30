// La tira de la semana con la letra del teléfono agrandada.
import { fireEvent, screen } from '@testing-library/react-native';
import { useWindowDimensions } from 'react-native';

import es from '@shared/i18n/locales/es.json';
import { renderizar } from '@shared/testing/renderizar';

import { TiraDeDias } from '../components/TiraDeDias';

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: jest.fn(),
}));

const { irAHoy, semanaAnterior, semanaSiguiente } = es.agenda;
const alElegir = jest.fn();

/** Los botones en el orden en que se ven y se leen. */
function botonesConLetra(fontScale: number, dia: string): string[] {
  jest
    .mocked(useWindowDimensions)
    .mockReturnValue({ width: 390, height: 844, scale: 3, fontScale });
  renderizar(
    <TiraDeDias
      dia={dia}
      hoy="2026-12-29"
      alElegir={alElegir}
      tintes={() => []}
      decir={(escrito) => escrito}
    />,
  );
  return screen
    .getAllByRole('button')
    .map(({ props }) => String(props.accessibilityLabel))
    .filter((nombre) => [irAHoy, semanaAnterior, semanaSiguiente].includes(nombre));
}

it('con la letra normal, «Ir a hoy» va junto a las flechas', () => {
  expect(botonesConLetra(1, '2027-01-05')).toEqual([irAHoy, semanaAnterior, semanaSiguiente]);
});

it('con la letra grande baja debajo de los días, y no empuja las flechas fuera', () => {
  expect(botonesConLetra(2, '2027-01-05')).toEqual([semanaAnterior, semanaSiguiente, irAHoy]);
  fireEvent.press(screen.getByRole('button', { name: irAHoy }));
  expect(alElegir).toHaveBeenCalledWith('2026-12-29');
});

it.each([1, 2])('si ya se mira hoy no está, con la letra a %s', (letra) => {
  expect(botonesConLetra(letra, '2026-12-29')).toEqual([semanaAnterior, semanaSiguiente]);
});
