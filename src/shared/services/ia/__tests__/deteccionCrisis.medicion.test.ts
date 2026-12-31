// Cuánto tarda el Modo Crisis con textos largos y repetidos.
//
// Corre en el teléfono antes de enviar nada, y una expresión mal escrita no se nota con una
// frase: se nota cuando alguien pega un texto larguísimo y la pantalla se queda parada.
// «My dad» seguido de mil palabras de una letra llegó a tardar casi un segundo.
import { hayCrisis } from '../deteccionCrisis';

const VECES = 1000;
const repetido = (pieza: string, veces = VECES): string => `${pieza} `.repeat(veces);

const TEXTOS: Readonly<Record<string, string>> = {
  'my dad y mil palabras de una letra': `my dad ${repetido('a')}`,
  'mi papá y mil palabras de una letra': `mi papá ${repetido('a')}`,
  'la misma persona, muchas veces': repetido('mi esposo'),
  'la misma persona, muchas veces, en inglés': repetido('my dad a'),
  'no, muchas veces': repetido('ya no'),
  'el principio de una señal, sin acabarla': repetido('tengo ganas de'),
  'una palabra que pesa, muchas veces': repetido('dolor'),
  'signos sin letras': '¿?¡!'.repeat(VECES),
  caritas: repetido('😀'),
  espacios: `a${' '.repeat(5 * VECES)}b`,
  renglones: 'a\n'.repeat(VECES),
  'una sola palabra enorme': 'ab'.repeat(2 * VECES),
  'una palabra larguísima que no se conoce': 'quierovolveracasa'.repeat(200),
  'palabras que no se conocen, todas distintas': Array.from(
    { length: 200 },
    (_, i) => `m${(i * 7919).toString(26).replace(/\d/g, 'e')}`,
  ).join(' '),
  'un mensaje normal, cuarenta veces': repetido(
    'Hoy fui al trabajo y mi papá me dio un libro sobre la oración.',
    40,
  ),
};

/** Lo mejor de varias: lo que sobra es de lo que haga la máquina a la vez. */
function tarda(texto: string): number {
  return Math.min(
    ...Array.from({ length: 5 }, () => {
      const antes = performance.now();
      hayCrisis(texto);
      return performance.now() - antes;
    }),
  );
}

it.each(Object.entries(TEXTOS))('%s: menos de 50 ms', (_cual, texto) => {
  expect(tarda(texto)).toBeLessThan(50);
});

it('el doble de texto no tarda mucho más del doble', () => {
  const [uno = '', dos = ''] = [1, 2].map((veces) => `my dad ${repetido('a', veces * VECES)}`);
  // El milisegundo de más es para que no cuente el ruido cuando los dos son casi cero.
  expect(tarda(dos)).toBeLessThan(4 * tarda(uno) + 1);
});
