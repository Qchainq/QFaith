// La pregunta en Inicio, y la puerta para seguir una vez respondida.
import { fireEvent, screen } from '@testing-library/react-native';

import es from '@shared/i18n/locales/es.json';
import { demasiadoPequenos, interactivosDe, sinNombre } from '@shared/testing/accesibilidad';
import { renderizar } from '@shared/testing/renderizar';

import { ComoEstaTuCorazon } from '../components/ComoEstaTuCorazon';
import { DESPUES } from '../models/pulso';

const { pregunta, tarjeta, estados, hoy, masRespuestas } = es.pulso;
const alResponder = jest.fn();
const alVer = jest.fn();
beforeEach(() => jest.clearAllMocks());

const montar = (props: Partial<React.ComponentProps<typeof ComoEstaTuCorazon>> = {}) =>
  renderizar(<ComoEstaTuCorazon pulso={null} alResponder={alResponder} alVer={alVer} {...props} />);

it('pregunta, y ofrece paz, gratitud, ansiedad y las demás', () => {
  montar({ enTarjeta: true });
  expect(screen.getByRole('header', { name: pregunta })).toBeOnTheScreen();
  expect(screen.getByText(tarjeta.linea)).toBeOnTheScreen();
  const todos = interactivosDe(screen.UNSAFE_root);
  expect(todos.map(({ nombre }) => nombre)).toEqual([
    estados.enPaz,
    estados.agradecido,
    estados.ansioso,
    masRespuestas,
  ]);
  expect(sinNombre(todos)).toEqual([]);
  expect(demasiadoPequenos(todos)).toEqual([]);

  fireEvent.press(screen.getByRole('button', { name: estados.ansioso }));
  expect(alResponder).toHaveBeenLastCalledWith('ansioso');
  fireEvent.press(screen.getByRole('button', { name: masRespuestas }));
  expect(alResponder).toHaveBeenLastCalledWith(null);
});

it('ya respondida, invita a seguir donde se iba', () => {
  montar({ pulso: 'triste' });
  expect(screen.queryByText(pregunta)).toBeNull();
  expect(screen.getByText(tarjeta.seguir)).toBeOnTheScreen();
  const puerta = screen.getByRole('button', { name: hoy.triste });
  expect(puerta.props.accessibilityHint).toBe(tarjeta.seguir);
  fireEvent.press(puerta);
  expect(alVer).toHaveBeenCalledTimes(1);
});

it.each(DESPUES)(
  'de cómo se está después (%s) solo dice que ese rato ya se ha tenido',
  (despues) => {
    montar({ pulso: 'triste', despues });
    expect(screen.getByText(tarjeta.cerrado)).toBeOnTheScreen();
    // Inicio se abre con alguien al lado.
    expect(screen.queryByText(es.pulso.ahora.opciones[despues])).toBeNull();
    expect(interactivosDe(screen.UNSAFE_root)).toHaveLength(1);
  },
);
