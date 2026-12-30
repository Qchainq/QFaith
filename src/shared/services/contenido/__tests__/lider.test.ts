// Lo que llevan dentro las reuniones, las personas y las predicaciones.
import { inicializarI18n } from '@shared/i18n';

import { cumpleLegible } from '../enPalabras';
import { esquemaCumple, esquemaPasos } from '../lider';

beforeAll(() => void inicializarI18n());

it.each(['01-14', '02-29', '12-31'])('%s es un cumpleaños', (cumple) => {
  expect(esquemaCumple.safeParse(cumple).success).toBe(true);
});

it.each(['02-30', '13-01', '1-4', '2000-01-14', ''])('«%s» no lo es', (cumple) => {
  expect(esquemaCumple.safeParse(cumple).success).toBe(false);
});

it('se escribe sin año, en su idioma', () => {
  expect(cumpleLegible('01-14', 'es')).toBe('14 de enero');
  expect(cumpleLegible('02-29', 'en')).toBe('February 29');
});

it('un paso que no se entiende no se da por no puesto: no se abre', () => {
  // Al guardar lo siguiente, se perdería sin decirlo.
  expect(esquemaPasos.safeParse([{ id: 'a', texto: 'Presupuesto', hecho: 'sí' }]).success).toBe(
    false,
  );
});
