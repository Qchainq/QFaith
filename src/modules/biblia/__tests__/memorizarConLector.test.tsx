// Que el lector de pantalla no diga lo que se está intentando recordar.
//
// En su propio archivo porque hace falta el `Text` de verdad: el de mentira no hace un enlace
// de lo que se toca dentro de un texto, que es lo que el lector lee palabra por palabra.
import { screen } from '@testing-library/react-native';

import es from '@shared/i18n/locales/es.json';

import { elTexto, montar, pulsar, titulo, tocar } from './pestanaBiblia';

jest.mock('@shared/services/supabase/rest', () => jest.requireActual('./servidorDeBiblias'));
jest.mock('react-native/Libraries/Text/Text', () =>
  jest.requireActual('react-native/Libraries/Text/Text'),
);

const { memorizar } = es.biblia;

it('las palabras tapadas no son enlaces, y no se ofrece tocarlas', async () => {
  montar({ clave: 't1:RUT:3' });
  await elTexto('t1 RUT 3');
  await tocar('t1 RUT 3', 5);
  await pulsar(memorizar.memorizar);
  await titulo('Rut 3:5');
  for (const cual of [memorizar.tapar, memorizar.taparMas, memorizar.taparMas]) await pulsar(cual);

  const parrafo = screen.getByLabelText(memorizar.todoTapado);
  const papeles = parrafo
    .findAll(({ type, props }) => typeof type === 'string' && props.onStartShouldSetResponder)
    .map(({ props }) => props.accessibilityRole);
  expect(papeles.length).toBeGreaterThan(0);
  expect(papeles).not.toContain('link');
  expect(screen.getByLabelText(memorizar.decirSinTocar)).toBeTruthy();
});
