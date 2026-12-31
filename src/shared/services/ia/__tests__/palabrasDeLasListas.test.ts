// Que las palabras con las que se corrigen las erratas sean las de las listas de ahora.
//
// `palabrasDeLasListas.ts` sale de `senalesDeCrisis` y `senalesQueSeJuntan`. Va hecho, y no se
// saca en el teléfono, porque tardaría cerca de un segundo en uno modesto. Al cambiar una lista:
//
//   npm run ia:palabras
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import {
  EXCEPCIONES_EN,
  EXCEPCIONES_ES,
  HISTORIAS_EN,
  HISTORIAS_ES,
  PREGUNTAS_EN,
  PREGUNTAS_ES,
  SENALES_EN,
  SENALES_ES,
} from '../senalesDeCrisis';
import { JUNTAS_EN, JUNTAS_ES, type Juntas } from '../senalesQueSeJuntan';
import { palabrasDe } from './palabrasDeUnaLista';

const ARCHIVO = join(__dirname, '../palabrasDeLasListas.ts');

/** Lo que en las listas ya es una errata: a eso no se corrige. */
const YA_ES_UNA_ERRATA =
  /^(?:su(?!icid)i?[sc]{1,2}i?d|matarmr?$|mtarme|matrme|matrame|matame|amtarme|matsrme|sucide)/;

function vocabulario(
  senales: readonly string[],
  juntas: readonly Juntas[],
  lasDemas: readonly string[],
) {
  const [pesan, sabidas] = [
    [...senales, ...juntas.flatMap(({ todas }) => todas)],
    [...lasDemas, ...juntas.flatMap(({ salvo = '' }) => salvo)],
  ].map((patrones) => palabrasDe(patrones).filter((una) => !YA_ES_UNA_ERRATA.test(una)));
  const enteras = (palabras: readonly string[] = []) =>
    palabras.filter((una) => !una.endsWith('~'));
  const raices = (palabras: readonly string[] = []) =>
    palabras.filter((una) => una.endsWith('~') && una.length > 4).map((una) => una.slice(0, -1));
  const yaPesa = new Set(enteras(pesan));
  return {
    PESAN: enteras(pesan),
    RAICES: raices(pesan),
    SABIDAS: enteras(sabidas).filter((una) => !yaPesa.has(una)),
    RAICES_SABIDAS: raices(sabidas),
  };
}

/** En renglones, como los deja Prettier. */
function enRenglones(palabras: readonly string[]): string {
  const renglones: string[] = [];
  let este = '';
  for (const palabra of palabras) {
    if (este.length + palabra.length > 93) {
      renglones.push(este);
      este = '';
    }
    este += este === '' ? palabra : ` ${palabra}`;
  }
  return [...renglones, este].map((renglon) => `  '${renglon}',\n`).join('');
}

const loQueDeberiaDecir = (): string => {
  const listas = Object.entries({
    ES: vocabulario(SENALES_ES, JUNTAS_ES, [...EXCEPCIONES_ES, HISTORIAS_ES, ...PREGUNTAS_ES]),
    EN: vocabulario(SENALES_EN, JUNTAS_EN, [...EXCEPCIONES_EN, HISTORIAS_EN, ...PREGUNTAS_EN]),
  }).flatMap(([idioma, suyo]) =>
    Object.entries(suyo).map(
      ([cual, palabras]) =>
        `export const ${cual}_${idioma}: readonly string[] = [\n${enRenglones(palabras)}];\n`,
    ),
  );
  return `// Las palabras que hay en las listas de crisis, para reconocer una errata (\`erratas.ts\`).
//
// **No se escribe a mano.** Sale de \`senalesDeCrisis\` y \`senalesQueSeJuntan\`:
//
//   npm run ia:palabras
//
// \`PESAN\` son las que hacen una señal; \`SABIDAS\`, las de las excepciones. De las \`RAICES\` solo
// se conoce cómo empiezan.

${listas.join('\n')}`;
};

it('están las de las listas de ahora', () => {
  const texto = loQueDeberiaDecir();
  if (process.env.ESCRIBIR === '1') writeFileSync(ARCHIVO, texto);
  // Sin `toBe`: si no coincide, enseñar la diferencia no ayuda.
  expect(readFileSync(ARCHIVO, 'utf8') === texto).toBe(true);
});
