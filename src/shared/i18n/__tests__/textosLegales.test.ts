// Los huecos de los textos legales se rellenan con buscar y reemplazar, en los seis a la vez.
//
// Uno partido en dos renglones no lo encuentra nadie: el documento se publicaría con el
// hueco puesto, y justo en el idioma que quien lo rellena no lee.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const CARPETA = join(__dirname, '../../../../docs/legal');
const leer = (archivo: string): string => readFileSync(join(CARPETA, `${archivo}.md`), 'utf8');

/** Los que nombra la guía. `[plazo…]` no es uno: son varios, cada uno con su frase. */
const HUECOS = [...leer('README').matchAll(/`(\[[^\]`…]+\])`/g)].map(([, hueco = '']) => hueco);

const veces = (texto: string, hueco: string): number => texto.split(hueco).length - 1;

it.each([
  ['politica-de-privacidad', 'privacy-policy'],
  ['condiciones-de-uso', 'terms-of-use'],
  ['eliminar-la-cuenta', 'delete-your-account'],
])('los huecos de «%s» y «%s» son los mismos, y ninguno está partido', (enEspanol, enIngles) => {
  expect(HUECOS.length).toBeGreaterThan(8);
  for (const archivo of [enEspanol, enIngles]) {
    const texto = leer(archivo);
    const enUnRenglon = texto.replace(/\s+/g, ' ');
    const partidos = HUECOS.filter((hueco) => veces(texto, hueco) !== veces(enUnRenglon, hueco));
    expect([archivo, partidos]).toEqual([archivo, []]);
  }
  const losDe = (archivo: string) => HUECOS.filter((hueco) => leer(archivo).includes(hueco));
  expect(losDe(enIngles)).toEqual(losDe(enEspanol));
});
