// Lo que cambia entre dos versiones, que es lo que se resalta para elegir.
import { compararTextos, type Trozo } from '../diferencias';

/** Lo que cambia, entre corchetes. */
const marcado = (trozos: readonly Trozo[]): string =>
  trozos.map(({ texto, cambia }) => (cambia ? `[${texto}]` : texto)).join('');
const comparar = (uno: string, otro: string): readonly string[] =>
  compararTextos(uno, otro).map(marcado);

it('se resalta la palabra que cambia, entera', () => {
  expect(comparar('Hoy cenamos juntos en casa', 'Hoy cantamos juntos en casa')).toEqual([
    'Hoy [cenamos] juntos en casa',
    'Hoy [cantamos] juntos en casa',
  ]);
});

it('lo que solo está en una, solo se resalta en esa', () => {
  expect(comparar('Una tarde larga', 'Una tarde larga. Y volvimos andando.')).toEqual([
    'Una tarde larga',
    'Una tarde larga[. Y volvimos andando.]',
  ]);
  expect(comparar('', 'Algo')).toEqual(['', '[Algo]']);
});

it('de una frase reescrita no quedan palabras sueltas sin resaltar', () => {
  expect(comparar('Fuimos a casa y dormimos', 'Volvimos a pie y cenamos')).toEqual([
    '[Fuimos a casa y dormimos]',
    '[Volvimos a pie y cenamos]',
  ]);
});

it('dos cambios lejos uno de otro van aparte', () => {
  const [uno] = comparar(
    'Ayer hablé con mi hermana por teléfono un buen rato',
    'Hoy hablé con mi hermana por teléfono un ratito',
  );
  expect(uno).toBe('[Ayer] hablé con mi hermana por teléfono un [buen rato]');
});

it('iguales, no se resalta nada', () => {
  expect(comparar('Lo mismo', 'Lo mismo')).toEqual(['Lo mismo', 'Lo mismo']);
});

it('siempre se puede volver a leer entero, y dos textos larguísimos no lo bloquean', () => {
  const largo = (semilla: number): string =>
    Array.from({ length: 4_000 }, (_, i) => `p${(i * semilla) % 997}`).join(' ');
  const [uno, otro] = [largo(7), largo(11)];
  const antes = Date.now();
  const [deUno, deOtro] = compararTextos(uno, otro);

  expect(deUno.map(({ texto }) => texto).join('')).toBe(uno);
  expect(deOtro.map(({ texto }) => texto).join('')).toBe(otro);
  expect(Date.now() - antes).toBeLessThan(1_000);
});
