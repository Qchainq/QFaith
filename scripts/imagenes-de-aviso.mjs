// Las imágenes de los avisos: el paisaje de la aplicación, a tres horas, y el icono grande
// de Android. Los colores salen de `tokens.ts`, y los montes, el camino y la luna de los
// propios dibujos: si allí cambian, aquí también.
//
//   node --no-warnings scripts/imagenes-de-aviso.mjs
//
// Hace falta Playwright con su Chromium, que no es una dependencia del proyecto: esto se
// ejecuta solo cuando cambia el dibujo, y lo que sale se guarda en `assets`.
import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const deLaApp = (ruta) => {
  const entera = join(raiz, ruta);
  if (!existsSync(entera)) throw new Error(`No está ${entera}`);
  return readFileSync(entera, 'utf8');
};

// ---------- Lo que ya existe en la aplicación ----------

// Node quita los tipos solo: `tokens.ts` no importa nada.
const { escena } = await import(join(raiz, 'src/shared/theme/tokens.ts'));

const encontrar = (texto, patron, que) => {
  const hallado = texto.match(patron);
  if (!hallado) throw new Error(`No se encuentra ${que}: ¿ha cambiado el dibujo?`);
  return hallado[1];
};
const paisaje = deLaApp('src/shared/components/dibujos/Paisaje.tsx');
const noche = deLaApp('src/shared/components/dibujos/Noche.tsx');
const MONTES = [
  ...encontrar(paisaje, /const MONTES = \[([\s\S]*?)\]/, 'los montes').matchAll(/'(M[^']+Z)'/g),
].map(([, d]) => d);
const CAMINO = encontrar(paisaje, /const CAMINO =\s*'(M[^']+Z)'/, 'el camino');
/** De radio 28 y con el centro en el cero. */
const LUNA = encontrar(noche, /d="(M6 -28[^"]+Z)"/, 'la luna');

// ---------- La escena ----------

/** El lienzo de los montes, en `Paisaje.tsx`. */
const ANCHO_DE_MONTES = 390;

const mezcla = (uno, otro, cuanto) =>
  `#${[1, 3, 5]
    .map((i) => {
      const [de, a] = [uno, otro].map((color) => parseInt(color.slice(i, i + 2), 16));
      return Math.round(de + (a - de) * cuanto)
        .toString(16)
        .padStart(2, '0');
    })
    .join('')}`;

/**
 * Un cielo de la aplicación, sin su parte más alta: ahí es azul marino, como el fondo del
 * icono, y en una miniatura pesaría más que el horizonte. `desde`: cuánto se quita, de 0 a 1.
 */
const cielo = ({ colores, alturas }, desde) => {
  const primero = alturas.findIndex((altura) => altura > desde);
  const antes = alturas[primero - 1];
  const arriba = mezcla(
    colores[primero - 1],
    colores[primero],
    (desde - antes) / (alturas[primero] - antes),
  );
  return [
    { color: arriba, en: 0 },
    ...colores
      .slice(primero)
      .map((color, i) => ({ color, en: (alturas[primero + i] - desde) / (1 - desde) })),
  ]
    .map(({ color, en }) => `<stop offset="${en.toFixed(4)}" stop-color="${color}"/>`)
    .join('');
};

const arbol = ({ x, y, escala, color }) => `
  <g transform="translate(${x} ${y}) scale(${escala})">
    <rect x="-1.4" y="38" width="2.8" height="14" fill="${escena.arboles.tronco}"/>
    <path d="M-10.8 40 C-10.8 22 -6.8 0 0 0 C6.8 0 10.8 22 10.8 40 Z" fill="${color}"/>
  </g>`;

/**
 * Siempre el mismo sitio: cambia la hora. Todo lo que dice algo cae en el cuadrado del
 * centro, que es lo que se ve con el aviso cerrado; los árboles, fuera.
 */
const escenaEn = ({
  ancho,
  alto,
  horizonte,
  cual,
  sinLoAlto,
  momento,
  astro,
  montes,
  camino,
  arboles = [],
  estrellas = [],
}) => {
  const colores = escena.montes[momento];
  const deNoche = momento === 'noche';
  const { x, y, r } = astro;
  const halo = r * 2.7;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${ancho}" height="${alto}" viewBox="0 0 ${ancho} ${alto}">
  <defs>
    <linearGradient id="cielo" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="${horizonte}">
      ${cielo(escena.cielo[cual], sinLoAlto)}
    </linearGradient>
    <radialGradient id="halo">
      <stop offset="0.3" stop-color="${escena.sol}" stop-opacity="${deNoche ? 0.18 : 0.62}"/>
      <stop offset="0.66" stop-color="${escena.sol}" stop-opacity="${deNoche ? 0.06 : 0.2}"/>
      <stop offset="1" stop-color="${escena.sol}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="${ancho}" height="${alto}" fill="url(#cielo)"/>
  ${estrellas.map(([cx, cy, cr]) => `<circle cx="${cx}" cy="${cy}" r="${cr}" fill="${escena.luna}" opacity="0.85"/>`).join('')}
  <circle cx="${x}" cy="${y}" r="${halo}" fill="url(#halo)"/>
  ${
    deNoche
      ? `<path d="${LUNA}" transform="translate(${x} ${y}) scale(${r / 28})" fill="${escena.luna}"/>`
      : `<circle cx="${x}" cy="${y}" r="${r}" fill="${escena.sol}"/>`
  }
  ${montes
    .map(
      ({ forma, color, baja }) =>
        `<path d="${MONTES[forma]}" transform="translate(0 ${baja}) scale(${ancho / ANCHO_DE_MONTES})" fill="${colores[color]}"/>`,
    )
    .join('')}
  <path d="${CAMINO}" transform="translate(${camino.x} ${camino.y}) scale(${camino.escala})" fill="${escena.camino[momento]}"/>
  ${arboles.map((uno, i) => arbol({ ...uno, color: escena.arboles[momento][i % 2] })).join('')}
</svg>`;
};

/** La tierra de las tres del iPhone. */
const TIERRA = {
  ancho: 1000,
  alto: 500,
  horizonte: 262,
  montes: [
    { forma: 0, color: 0, baja: 214 },
    { forma: 1, color: 1, baja: 176 },
    { forma: 2, color: 3, baja: 128 },
  ],
  camino: { x: 156, y: 253, escala: '1.4 0.98' },
  arboles: [
    { x: 164, y: 262, escala: 2.3 },
    { x: 214, y: 292, escala: 1.8 },
  ],
};

const IMAGENES = [
  {
    destino: 'assets/aviso/manana.jpg',
    ...TIERRA,
    cual: 'amanecer',
    sinLoAlto: 0.7,
    momento: 'dia',
    astro: { x: 402, y: 186, r: 92 },
  },
  {
    destino: 'assets/aviso/tarde.jpg',
    ...TIERRA,
    cual: 'atardecer',
    sinLoAlto: 0.5,
    momento: 'dia',
    astro: { x: 592, y: 200, r: 92 },
  },
  {
    destino: 'assets/aviso/noche.jpg',
    ...TIERRA,
    cual: 'noche',
    sinLoAlto: 0.2,
    momento: 'noche',
    astro: { x: 575, y: 132, r: 90 },
    estrellas: [
      [350, 78, 7],
      [425, 172, 6],
      [130, 70, 4],
      [215, 150, 3.5],
      [830, 120, 4],
      [920, 60, 3.5],
    ],
  },
  {
    destino: 'assets/icono/aviso-grande.png',
    ancho: 256,
    alto: 256,
    horizonte: 135,
    cual: 'amanecer',
    sinLoAlto: 0.7,
    momento: 'dia',
    montes: [
      { forma: 0, color: 0, baja: 118 },
      { forma: 1, color: 1, baja: 122 },
      { forma: 2, color: 3, baja: 128 },
    ],
    camino: { x: -24, y: 128, escala: '0.6 0.5' },
    astro: { x: 92, y: 96, r: 42 },
  },
];

// ---------- De dibujo a imagen ----------

const CALIDAD = 95;
const navegador = await chromium.launch();
try {
  for (const imagen of IMAGENES) {
    const pagina = await navegador.newPage({
      viewport: { width: imagen.ancho, height: imagen.alto },
    });
    await pagina.setContent(`<style>body{margin:0}svg{display:block}</style>${escenaEn(imagen)}`);
    const path = join(raiz, imagen.destino);
    mkdirSync(dirname(path), { recursive: true });
    await pagina.screenshot(
      imagen.destino.endsWith('.jpg') ? { path, type: 'jpeg', quality: CALIDAD } : { path },
    );
    await pagina.close();
    const kb = (statSync(path).size / 1024).toFixed(1);
    console.log(`${imagen.destino}  ${imagen.ancho}×${imagen.alto}  ${kb} KB`);
  }
} finally {
  await navegador.close();
}
