// De quién es un nombre escrito a mano.
import { crearQuienEs, crearReconocer, estaEntre } from '../use-cases/quienEs';

const persona = (id: string, nombre: string, nombresDeAntes: string[] = []) => ({
  id,
  nombre,
  nombresDeAntes,
});
const ids = (personas: ReturnType<typeof persona>[], escrito: string): string[] =>
  crearQuienEs(personas)(escrito).map(({ id }) => id);

const RUIZ = persona('ruiz', 'Marta Ruiz');
const GIL = persona('gil', 'Marta Gil');
const JOSE = persona('jose', 'José Ángel', ['Pepe']);

it.each([
  ['Marta Ruiz', ['ruiz']],
  ['  marta   RUIZ ', ['ruiz']],
  ['jose angel', ['jose']],
  ['José', ['jose']],
  ['Pepe', ['jose']],
  ['Ruiz', []],
  ['Mar', []],
  ['', []],
])('«%s»', (escrito, esperados) => {
  expect(ids([RUIZ, JOSE], escrito)).toEqual(esperados);
});

it('si hay dos Martas, «Marta» no es de ninguna; con su apellido, sí', () => {
  expect(ids([RUIZ, GIL], 'Marta')).toEqual([]);
  expect(ids([RUIZ, GIL], 'Marta Gil')).toEqual(['gil']);
  // Una se llama así sin más: es ella.
  expect(ids([RUIZ, persona('sola', 'Marta')], 'Marta')).toEqual(['sola']);
});

it('a la primera Marta se le puso el apellido al llegar otra: «Marta» ya no es de ninguna', () => {
  const ruiz = persona('ruiz', 'Marta Ruiz', ['Marta']);
  expect(crearReconocer([ruiz, GIL])('Marta')).toEqual({ suyas: [], dudosas: [ruiz, GIL] });
  // Ni si las dos se llamaron así.
  const gil = persona('gil', 'Marta Gil', ['Marta']);
  expect(crearReconocer([ruiz, gil])('Marta')).toEqual({ suyas: [], dudosas: [ruiz, gil] });
  // Sin otra con quien confundirla, lo de antes sigue siendo suyo.
  expect(ids([ruiz, JOSE], 'Marta')).toEqual(['ruiz']);
});

it('la que se llamó «Marta» y la que se llama así sin más: lo viejo es de una y lo nuevo, de otra', () => {
  const ruiz = persona('ruiz', 'Marta Ruiz', ['Marta']);
  const sola = persona('sola', 'Marta');
  for (const personas of [
    [ruiz, sola],
    [sola, ruiz],
  ]) {
    expect(crearReconocer(personas)('Marta')).toEqual({ suyas: [], dudosas: personas });
  }
  expect(ids([ruiz, sola], 'Marta Ruiz')).toEqual(['ruiz']);
  // Que ella misma volviera a su nombre de antes no la hace dos.
  expect(ids([persona('sola', 'Marta', ['Marta Gil', 'Marta'])], 'Marta')).toEqual(['sola']);
});

it('dos que se llaman igual: es de las dos', () => {
  expect(ids([RUIZ, persona('otra', 'Marta Ruiz')], 'marta ruiz')).toEqual(['ruiz', 'otra']);
});

it('se busca entre todos los que se nombran', () => {
  const quienEs = crearQuienEs([RUIZ, JOSE]);
  expect(estaEntre(JOSE, ['Rosa', 'pepe'], quienEs)).toBe(true);
  expect(estaEntre(JOSE, ['Rosa', 'Marta'], quienEs)).toBe(false);
});

it('de lo que podría ser de varias se sabe de cuáles', () => {
  const reconocer = crearReconocer([RUIZ, GIL, JOSE]);
  expect(reconocer('marta')).toEqual({ suyas: [], dudosas: [RUIZ, GIL] });
  expect(reconocer('Rosa')).toEqual({ suyas: [], dudosas: [] });
  // Que una empiece igual por dos de sus nombres no la hace dos.
  const ana = persona('ana', 'Ana Gil', ['Ana López']);
  expect(crearReconocer([ana])('Ana')).toEqual({ suyas: [ana], dudosas: [] });
});
