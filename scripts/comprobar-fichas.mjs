// `npm run fichas`: cuenta si cabe lo que se va a pegar en las fichas de las tiendas.
//
// Los textos están en `docs/tiendas/`, cada uno en su recuadro. Aquí se mira lo que se puede
// medir: el tamaño, que no quede nada por rellenar y que no se nombre lo que esta versión no
// tiene. Que lo que dicen sea verdad lo mira una persona.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const CARPETA = join(fileURLToPath(new URL('..', import.meta.url)), 'docs/tiendas');

/**
 * Lo que cabe en cada campo: las fuentes están en `docs/tiendas/fuentes.md`. En `bytes`, una
 * tilde cuenta dos.
 */
export const LIMITES = {
  'ficha-app-store': {
    Nombre: { maximo: 30 },
    Subtítulo: { maximo: 30 },
    'Texto promocional': { maximo: 170 },
    'Palabras clave': { maximo: 100, bytes: true },
    Descripción: { maximo: 4000 },
    Novedades: { maximo: 4000 },
  },
  'ficha-google-play': {
    Nombre: { maximo: 30 },
    'Descripción corta': { maximo: 80 },
    'Descripción completa': { maximo: 4000 },
    Novedades: { maximo: 500 },
  },
};
const IDIOMAS = ['Español', 'English'];
const NOTAS = {
  archivo: 'notas-de-revision',
  campo: 'Notas para Apple',
  maximo: 4000,
  bytes: true,
};

/** Los únicos sitios donde se puede decir que es gratis: Google no lo deja en los demás. */
const DONDE_CABE_GRATIS = ['Descripción completa'];

const cuanto = (texto, bytes) => (bytes ? Buffer.byteLength(texto, 'utf8') : [...texto].length);
const sinTildes = (texto) => texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** El primer recuadro que va detrás de un título, antes del título siguiente. */
export function campoDe(markdown, titulo) {
  const desde = markdown.split(new RegExp(`^#+ ${titulo}\\n`, 'm'))[1] ?? '';
  const hasta = desde.search(/^#+ .*$(?=\n\n)/m);
  return /^```text\n([\s\S]*?)\n```$/m.exec(hasta < 0 ? desde : desde.slice(0, hasta))?.[1] ?? null;
}

/** Los campos de un idioma. El que falta sale como `null`. */
export function leerFicha(tienda, markdown, idioma) {
  const suya = markdown.split(new RegExp(`^## ${idioma}\\n`, 'm'))[1]?.split(/^## /m)[0] ?? '';
  return Object.fromEntries(
    Object.keys(LIMITES[tienda]).map((campo) => [campo, campoDe(suya, campo)]),
  );
}

/** Lo que no puede salir en ningún texto de una tienda, y por qué. */
const NUNCA = [
  [/qfaith/i, 'sale el nombre interno'],
  [/\[[^\]]*\]/, 'queda algo por rellenar'],
  [/\p{Extended_Pictographic}/u, 'lleva un emoji'],
  [/\*\*|^#|\]\(/m, 'lleva marcas de formato, y las tiendas las enseñan tal cual'],
  [
    /acompañante|companion|\bIA\b|\bAI\b|inteligencia artificial|artificial intelligence|chatbot/i,
    'nombra la inteligencia artificial, que se publica apagada',
  ],
  [/premium|suscri|subscri/i, 'habla de suscripciones, y no hay'],
  [/[$€£]|\bUSD\b|\bEUR\b/, 'dice un precio'],
];

/** @returns {string[]} lo que está mal en un campo, sin decir de cuál. */
export function problemasDelCampo(campo, texto, { maximo, bytes = false }) {
  if (texto === null || texto.trim() === '') return ['está vacío o le falta su recuadro'];
  const problemas = NUNCA.filter(([patron]) => patron.test(texto)).map(([, que]) => que);
  const ocupa = cuanto(texto, bytes);
  if (ocupa > maximo)
    problemas.push(`ocupa ${ocupa} ${bytes ? 'bytes' : 'caracteres'} de ${maximo}`);
  if (/\bgrati|\bfree\b/i.test(texto) && !DONDE_CABE_GRATIS.includes(campo)) {
    problemas.push('dice que es gratis, y solo puede decirlo la descripción completa de Google');
  }
  return problemas;
}

/** Las reglas de Apple para las palabras clave. */
export function problemasDeLasClaves(claves, nombre, subtitulo) {
  const problemas = [];
  const palabras = claves.split(',');
  if (/,\s|\s,|,,|^,|,$/.test(claves)) {
    problemas.push('sobra un espacio o una coma: también ocupan');
  }
  const yaBuscadas = new Set(sinTildes(`${nombre} ${subtitulo}`).split(/[^\p{L}\p{N}]+/u));
  const vistas = new Set();
  for (const palabra of palabras.map((una) => una.trim())) {
    const limpia = sinTildes(palabra);
    if ([...palabra].length <= 2) problemas.push(`«${palabra}» es demasiado corta`);
    if (vistas.has(limpia)) problemas.push(`«${palabra}» está dos veces`);
    if (limpia.split(/\s+/).some((parte) => yaBuscadas.has(parte))) {
      problemas.push(`«${palabra}» ya está en el nombre o en el subtítulo`);
    }
    vistas.add(limpia);
  }
  return problemas;
}

/** Cada campo de cada ficha, con lo que ocupa y lo que está mal. */
export function revisar(leer) {
  const filas = [];
  const apuntar = (donde, campo, texto, limite, demas = []) =>
    filas.push({
      donde,
      campo,
      ocupa: texto === null ? 0 : cuanto(texto, limite.bytes),
      maximo: limite.maximo,
      problemas: [...problemasDelCampo(campo, texto, limite), ...demas],
    });

  for (const [tienda, limites] of Object.entries(LIMITES)) {
    const markdown = leer(tienda);
    for (const idioma of IDIOMAS) {
      const ficha = leerFicha(tienda, markdown, idioma);
      for (const [campo, limite] of Object.entries(limites)) {
        const texto = ficha[campo];
        const demas =
          campo === 'Palabras clave' && texto !== null
            ? problemasDeLasClaves(texto, ficha.Nombre ?? '', ficha['Subtítulo'] ?? '')
            : [];
        apuntar(`${tienda} · ${idioma}`, campo, texto, limite, demas);
      }
    }
  }
  // Las notas sí llevan huecos y dicen que es gratis: las lee quien revisa, no el público.
  const notas = campoDe(leer(NOTAS.archivo), NOTAS.campo);
  const ocupan = notas === null ? 0 : cuanto(notas, true);
  filas.push({
    donde: NOTAS.archivo,
    campo: NOTAS.campo,
    ocupa: ocupan,
    maximo: NOTAS.maximo,
    problemas: [
      ...(notas === null ? ['le falta su recuadro'] : []),
      ...(ocupan > NOTAS.maximo ? [`ocupan ${ocupan} bytes de ${NOTAS.maximo}`] : []),
      ...(/qfaith/i.test(notas ?? '') ? ['sale el nombre interno'] : []),
    ],
  });
  return filas;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const filas = revisar((nombre) => readFileSync(join(CARPETA, `${nombre}.md`), 'utf8'));
  let anterior = '';
  for (const { donde, campo, ocupa, maximo, problemas } of filas) {
    if (donde !== anterior) console.log(`\n${donde}`);
    anterior = donde;
    const marca = problemas.length === 0 ? '✓' : '✗';
    console.log(`  ${marca} ${campo.padEnd(21)} ${String(ocupa).padStart(4)} de ${maximo}`);
    for (const problema of problemas) console.log(`      ${problema}`);
  }
  const mal = filas.filter(({ problemas }) => problemas.length > 0).length;
  console.log(mal === 0 ? '\n✓ Todo cabe.' : `\n✗ Hay que corregir ${mal}.`);
  if (mal > 0) process.exitCode = 1;
}
