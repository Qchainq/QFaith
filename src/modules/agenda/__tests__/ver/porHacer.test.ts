// Las tareas, por lo que corren.
import { reunirTareas } from '../../use-cases/reunirDias';
import { porHacer } from '../../use-cases/ver/porHacer';
import { apunte, LUNES } from '../organizar/deEjemplo';

const titulos = (renglones: readonly { readonly titulo: string }[] | undefined) =>
  renglones?.map(({ titulo }) => titulo);

it('dentro de cada grupo, primero lo que más corre y después por la hora', () => {
  const de = (titulo: string, mas: object) => apunte({ titulo, fecha: LUNES, ...mas });
  const apuntes = [
    de('Puede esperar', { prioridad: 'baja', hora: '08:00' }),
    de('Sin decir, a las diez', { hora: '10:00' }),
    de('Sin decir, a las nueve', { hora: '09:00' }),
    de('Importante', { prioridad: 'importante' }),
    de('Urgente', { prioridad: 'urgente', hora: '20:00' }),
  ];
  const { grupos } = porHacer(reunirTareas({ apuntes }, LUNES));
  expect(grupos.map(({ grupo }) => grupo)).toEqual(['paraHoy']);
  expect(titulos(grupos[0]?.renglones)).toEqual([
    'Urgente',
    'Importante',
    'Sin decir, a las nueve',
    'Sin decir, a las diez',
    'Puede esperar',
  ]);
});

it('la que espera a otra va aparte hasta que esa se hace', () => {
  const compra = apunte({ id: 'compra', titulo: 'Comprar el material' });
  const montar = apunte({ titulo: 'Montarlo', esperaA: ['compra'], fecha: LUNES });
  const antes = porHacer(reunirTareas({ apuntes: [compra, montar] }, LUNES));
  expect(antes.esperan).toMatchObject([{ titulo: 'Montarlo', espera: 'Comprar el material' }]);
  expect(antes.grupos.map(({ grupo }) => grupo)).toEqual(['sinDia']);

  const hecha = { ...compra, completadaEn: '2027-01-04T09:00:00.000Z' };
  const despues = porHacer(reunirTareas({ apuntes: [hecha, montar] }, LUNES));
  expect(despues.esperan).toEqual([]);
  expect(titulos(despues.grupos[0]?.renglones)).toEqual(['Montarlo']);
});
