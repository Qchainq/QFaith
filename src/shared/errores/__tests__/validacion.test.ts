// Ningún mensaje de zod llega a la pantalla.
import { z } from 'zod';

import { claveDeValidacion } from '../validacion';

const fallo = (esquema: z.ZodType, valor: unknown) => {
  const leido = esquema.safeParse(valor);
  if (leido.success) throw new Error('Tenía que fallar');
  return claveDeValidacion(leido.error);
};

it('si el límite trae su clave, es esa', () => {
  expect(fallo(z.string().max(3, 'memorial.errores.tituloLargo'), 'cuatro')).toBe(
    'memorial.errores.tituloLargo',
  );
});

it.each([
  ['un límite sin la suya', z.string().max(3), 'cuatro'],
  ['algo que no es un número', z.number(), NaN],
  ['una lista de lo que no es', z.array(z.string().min(1)), ['']],
])('%s se dice con el mensaje de siempre, y no en inglés', (_cual, esquema, valor) => {
  expect(fallo(esquema, valor)).toBe('errores.validacion');
});
