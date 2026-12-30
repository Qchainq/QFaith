// Cuánto se tarda en leer cada capítulo de la Biblia, para repartir un plan de lectura por
// lo que se lee y no por el número de capítulos: el Salmo 117 tiene dos versículos, y el 119
// ocupa casi cien veces más.
//
//   node scripts/pesos-de-la-biblia.mjs
//
// Cuenta las palabras de la Reina-Valera 1909, que es la que viene con el proyecto, y escribe
// `src/modules/planes/models/pesos.ts`. En otra traducción el número cambia, pero un capítulo
// largo lo es en todas. No hace falta repetirlo salvo que cambie el archivo del texto.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const TEXTO = 'supabase/biblia/rv1909.csv';
const SALIDA = 'src/modules/planes/models/pesos.ts';
const CAPITULOS = 1189;

/** `GEN,1,1,"En el principio…"`. Dentro del texto, unas comillas van dobles. */
const VERSICULO = /^([1-3A-Z]{3}),(\d+),\d+,(?:"((?:[^"]|"")*)"|(.*))$/;

const palabras = new Map();
const lineas = readFileSync(join(raiz, TEXTO), 'utf8').trimEnd().split(/\r?\n/);
for (const linea of lineas.slice(1)) {
  const leida = linea.match(VERSICULO);
  if (!leida) throw new Error(`No se entiende esta línea de ${TEXTO}: ${linea.slice(0, 60)}`);
  const [, libro, capitulo, conComillas, sinComillas] = leida;
  const texto = conComillas ?? sinComillas;
  const suyos = palabras.get(libro) ?? [];
  const cual = Number(capitulo) - 1;
  suyos[cual] = (suyos[cual] ?? 0) + texto.split(/\s+/).filter(Boolean).length;
  palabras.set(libro, suyos);
}

const total = [...palabras.values()].reduce((suma, suyos) => suma + suyos.length, 0);
if (total !== CAPITULOS) throw new Error(`Han salido ${total} capítulos, y son ${CAPITULOS}`);

const renglones = [...palabras].map(([libro, suyos]) => {
  const enDecenas = Array.from(suyos, (cuantas) => Math.max(1, Math.round(cuantas / 10)));
  return `${libro} ${enDecenas.join(' ')}`;
});

writeFileSync(
  join(raiz, SALIDA),
  `// Las palabras de cada capítulo, en decenas, contadas en la Reina-Valera 1909.
//
// Lo escribe \`scripts/pesos-de-la-biblia.mjs\`: no se corrige a mano. Un renglón por libro, y
// en él sus capítulos.
const DECENAS = \`
${renglones.join('\n')}
\`;

/** Palabras de cada capítulo, en decenas, por libro. El primero es el capítulo 1. */
export const PESOS: ReadonlyMap<string, readonly number[]> = new Map(
  DECENAS.trim()
    .split('\\n')
    .map((renglon) => {
      const [libro = '', ...suyos] = renglon.split(' ');
      return [libro, suyos.map(Number)];
    }),
);
`,
);
console.log(`${SALIDA}: ${total} capítulos de ${palabras.size} libros`);
