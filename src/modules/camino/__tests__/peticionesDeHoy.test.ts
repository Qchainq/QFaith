import { peticion } from '@modules/personas/__tests__/deEjemplo';
import { moverDia } from '@shared/i18n/calendario';

import { CUANTAS_PETICIONES, peticionesDeHoy } from '../use-cases/peticionesDeHoy';
import { HOY } from './hoyDePrueba';

const varias = (cuantas: number) =>
  Array.from({ length: cuantas }, (_, i) => peticion(`Petición ${i}`, []));

it('solo las que siguen abiertas, y pocas', () => {
  const respondida = { ...peticion('Respondida', []), estado: 'answered' as const };
  expect(peticionesDeHoy([], HOY)).toEqual([]);
  expect(peticionesDeHoy([respondida, ...varias(2)], HOY).map(({ titulo }) => titulo)).toEqual([
    'Petición 0',
    'Petición 1',
  ]);
  expect(peticionesDeHoy(varias(10), HOY)).toHaveLength(CUANTAS_PETICIONES);
});

it('el mismo día son las mismas, y en unos días han salido todas', () => {
  const todas = varias(7);
  expect(peticionesDeHoy(todas, HOY)).toEqual(peticionesDeHoy([...todas].reverse(), HOY));
  const vistas = new Set(
    Array.from({ length: 7 }, (_, i) => peticionesDeHoy(todas, moverDia(HOY, i))).flatMap((unas) =>
      unas.map(({ id }) => id),
    ),
  );
  expect(vistas.size).toBe(7);
});
