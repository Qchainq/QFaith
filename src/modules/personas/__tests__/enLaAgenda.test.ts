import { losNombrados } from '../use-cases/enLaAgenda';
import { crearQuienEs } from '../use-cases/quienEs';
import { loDe, proceso } from './deAcompanar';
import { persona } from './deEjemplo';

const MARTA = persona('Marta Ruiz');
const LUIS = persona('Luis');
const quienEs = crearQuienEs([MARTA, LUIS]);
const los = { de: (id: string) => (id === MARTA.id ? loDe({ proceso: proceso() }) : loDe()) };

it('dice quién tiene ficha y con quién se camina', () => {
  expect(losNombrados(['Marta', 'Luis', 'Julián'], quienEs, los)).toEqual([
    { nombre: 'Marta', id: MARTA.id, camina: true },
    { nombre: 'Luis', id: LUIS.id, camina: false },
    { nombre: 'Julián', id: null, camina: false },
  ]);
});

it('a la misma persona, dicha de dos maneras, se va una sola vez', () => {
  expect(losNombrados(['Marta', 'Marta Ruiz'], quienEs, los).map(({ id }) => id)).toEqual([
    MARTA.id,
    null,
  ]);
});

it('si dos se llaman igual, no se sabe de cuál es', () => {
  const otra = { ...MARTA, id: 'otra' };
  expect(losNombrados(['Marta Ruiz'], crearQuienEs([MARTA, otra]), los)[0]?.id).toBeNull();
});
