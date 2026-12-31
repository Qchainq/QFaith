// `npm run paginas`: las páginas web que piden las tiendas, desde los textos que ya hay.
//
// Privacidad, condiciones y eliminar la cuenta salen de `docs/legal/`; la ayuda, de los
// textos de la aplicación. Cada página lleva los dos idiomas, porque la aplicación guarda
// una sola dirección por documento.
//
//   npm run paginas                      Las definitivas. Se niega mientras quede un hueco.
//   npm run paginas -- --vista-previa    Marcadas como borrador, para mirarlas.
//
// Y según lo que ofrezca la versión que se publica:
//
//   --con-google-y-apple    La ayuda explica qué saben si se entra con ellos.
//   --con-acompanante       Se puede nombrar el Acompañante. Sin esto, que un texto lo nombre
//                           es un error: se estaría explicando algo que no sale.
//
// Las páginas no llevan guiones, ni cookies, ni letras o imágenes de otro sitio: quien las
// abre no le pide nada a nadie más.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

const RAIZ = fileURLToPath(new URL('..', import.meta.url));
const MARCA = 'Agenda de Líder';
const IDIOMAS = ['es', 'en'];

/** De qué archivo sale cada página. La ayuda no está: sale de los textos de la aplicación. */
export const DOCUMENTOS = {
  privacidad: { es: 'politica-de-privacidad', en: 'privacy-policy' },
  condiciones: { es: 'condiciones-de-uso', en: 'terms-of-use' },
  'eliminar-cuenta': { es: 'eliminar-la-cuenta', en: 'delete-your-account' },
};

/** Lo que solo está en las páginas. Lo demás sale de los documentos y de la aplicación. */
const TEXTOS = {
  es: {
    nombres: {
      index: 'Inicio',
      ayuda: 'Ayuda',
      privacidad: 'Política de privacidad',
      condiciones: 'Condiciones de uso',
      'eliminar-cuenta': 'Eliminar tu cuenta',
    },
    enElOtro: 'Leer en español',
    paginas: 'Otras páginas',
    presentacion:
      'Un lugar privado para tu vida de fe: tu diario, tus oraciones, tu lectura de la Biblia y lo que preparas como líder.',
    masSobrePrivacidad: 'Qué va cifrado y qué no, con todo detalle, está en la',
  },
  en: {
    nombres: {
      index: 'Home',
      ayuda: 'Help',
      privacidad: 'Privacy policy',
      condiciones: 'Terms of use',
      'eliminar-cuenta': 'Delete your account',
    },
    enElOtro: 'Read in English',
    paginas: 'Other pages',
    presentacion:
      'A private place for your life of faith: your journal, your prayers, your Bible reading and what you prepare as a leader.',
    masSobrePrivacidad: 'What is encrypted and what isn’t, in full detail, is in the',
  },
};

const BORRADOR = {
  es: 'BORRADOR. Es solo para revisarlo: no se publica así.',
  en: 'DRAFT. For review only: not to be published like this.',
};

// ── De los documentos a HTML ─────────────────────────────────────────────

const escapar = (texto) =>
  texto.replace(
    /[&<>"]/g,
    (letra) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[letra],
  );

const CORREO = /[^\s@<>()[\]·,;:]+@[^\s@<>()[\]·,;:]+\.[a-z]{2,}/i;
/** Un hueco sin rellenar. `[texto](dirección)` no lo es: es un enlace. */
const HUECO = /\[([^\]]+)\](?!\()/;
const ENLACE = /\[([^\]]+)\]\(([^)\s]+)\)/;
const DIRECCION = /https:\/\/[^\s<>()[\]]*[^\s<>()[\].,;:]/;
const NEGRITA = /\*\*(.+?)\*\*/;
const PARTES = new RegExp(
  [ENLACE, NEGRITA, HUECO, DIRECCION, CORREO].map(({ source }) => `(?:${source})`).join('|'),
  'gi',
);

/** Entre documentos se enlazan por su archivo, y en la web cada uno es media página. */
function destino(direccion) {
  if (/^https:\/\//.test(direccion)) return direccion;
  for (const [pagina, archivos] of Object.entries(DOCUMENTOS)) {
    for (const idioma of IDIOMAS) {
      if (direccion === `${archivos[idioma]}.md`) return `${pagina}.html#${idioma}`;
    }
  }
  throw new Error(`No sé a dónde lleva el enlace «${direccion}».`);
}

function enLinea(texto) {
  let html = '';
  let hasta = 0;
  const suelto = (trozo) => {
    if (/\*\*|`|\]\(/.test(trozo)) throw new Error(`No sé pintar esto: «${trozo.trim()}».`);
    return escapar(trozo);
  };
  for (const hallado of texto.matchAll(PARTES)) {
    const [entero, deEnlace, direccion, enNegrita, deHueco] = hallado;
    html += suelto(texto.slice(hasta, hallado.index));
    hasta = hallado.index + entero.length;
    if (direccion !== undefined) {
      html += `<a href="${escapar(destino(direccion))}">${enLinea(deEnlace)}</a>`;
    } else if (enNegrita !== undefined) html += `<strong>${enLinea(enNegrita)}</strong>`;
    else if (deHueco !== undefined) html += `<mark>[${escapar(deHueco)}]</mark>`;
    else if (entero.startsWith('https:')) {
      html += `<a href="${escapar(entero)}">${escapar(entero)}</a>`;
    } else html += `<a href="mailto:${escapar(entero)}">${escapar(entero)}</a>`;
  }
  return html + suelto(texto.slice(hasta));
}

const celdas = (linea) =>
  linea
    .trim()
    .replace(/^\||\|$/g, '')
    .split('|')
    .map((celda) => enLinea(celda.trim()));

const sinEtiquetas = (html) => html.replace(/<[^>]+>/g, '');

/**
 * En un teléfono estrecho, o con la letra grande, cada fila se pone una celda debajo de otra
 * y cada una dice de qué columna es. Los `role` están para eso: al cambiarle la forma, hay
 * navegadores que dejan de contarla como tabla a quien la escucha.
 */
function tabla(lineas) {
  const [cabecera, raya, ...filas] = lineas;
  if (!/^\|[\s:|-]+\|$/.test(raya ?? '')) {
    throw new Error(`A esta tabla le falta la raya: «${cabecera}».`);
  }
  const columnas = celdas(cabecera);
  const cuerpo = filas.map((fila) => {
    const suyas = celdas(fila);
    if (suyas.length !== columnas.length) {
      throw new Error(`Esta fila no tiene las columnas de su tabla: «${fila}».`);
    }
    const [primera, ...demas] = suyas;
    const resto = demas.map(
      (una, i) => `<td role="cell" data-columna="${sinEtiquetas(columnas[i + 1])}">${una}</td>`,
    );
    return `<tr role="row"><th role="rowheader" scope="row">${primera}</th>${resto.join('')}</tr>`;
  });
  const titulos = columnas.map((una) => `<th role="columnheader" scope="col">${una}</th>`);
  return `<table role="table"><thead role="rowgroup"><tr role="row">${titulos.join('')}</tr></thead>
<tbody role="rowgroup">${cuerpo.join('\n')}</tbody></table>`;
}

function lista(lineas, etiqueta, marca) {
  const puntos = [];
  for (const linea of lineas) {
    if (marca.test(linea)) puntos.push(linea.replace(marca, ''));
    else if (/^\s+\S/.test(linea) && !/^\s+(?:-|\d+\.) /.test(linea)) {
      puntos.push(`${puntos.pop()} ${linea.trim()}`);
    } else throw new Error(`Esta lista no se entiende: «${linea.trim()}».`);
  }
  return `<${etiqueta}>${puntos.map((uno) => `<li>${enLinea(uno)}</li>`).join('\n')}</${etiqueta}>`;
}

/**
 * Solo lo que usan los documentos. **Lo que no sabe pintar es un error**: en un texto legal,
 * una frase que se pierde o sale rara es peor que una página que no se hace.
 */
export function aHtml(markdown) {
  return markdown
    .replace(/\r\n/g, '\n')
    .split(/\n[ \t]*\n+/)
    .map((bloque) => bloque.replace(/^\n+|\s+$/g, ''))
    .filter((bloque) => bloque !== '')
    .map((bloque) => {
      const lineas = bloque.split('\n');
      const titulo = /^(#{1,3}) (.+)$/.exec(bloque);
      if (titulo) return `<h${titulo[1].length}>${enLinea(titulo[2])}</h${titulo[1].length}>`;
      if (lineas.every((linea) => linea.startsWith('>'))) {
        return `<blockquote>${aHtml(lineas.map((una) => una.replace(/^> ?/, '')).join('\n'))}</blockquote>`;
      }
      if (lineas.every((linea) => linea.startsWith('|'))) return tabla(lineas);
      if (/^- /.test(bloque)) return lista(lineas, 'ul', /^- /);
      if (/^1\. /.test(bloque)) return lista(lineas, 'ol', /^\d+\. /);
      if (
        /^(?:#|```|!\[|[ \t]|[-*_]{3}|\* |\d+\. )/.test(bloque) ||
        /\n(?:[-#>|]|\d+\. )/.test(bloque)
      ) {
        throw new Error(`No sé pintar esto: «${lineas[0].trim()}…». ¿Falta un renglón en blanco?`);
      }
      return `<p>${enLinea(lineas.map((linea) => linea.trim()).join(' '))}</p>`;
    })
    .join('\n');
}

// ── Lo que falta para poder publicarlas ──────────────────────────────────

const AVISOS_DE_BORRADOR =
  /\bBORRADOR\b|\bDRAFT\b|No tiene validez legal|Not legally valid|No se publica así|Do not publish/;
const ACOMPANANTE = /\bAcompañante\b|\bCompanion\b/g;

/** El de la política, en su último apartado. Los demás tienen que decir el mismo. */
export function correoDeContacto(politica) {
  return CORREO.exec(politica.slice(politica.lastIndexOf('\n## ')))?.[0] ?? null;
}

/**
 * @param {Record<string, string>} documentos el texto de cada archivo, sin su `.md`
 * @returns {string[]} lo que hay que resolver antes de publicar; vacío si ya se puede
 */
export function loQueFalta(documentos, { conAcompanante = false } = {}) {
  const faltas = [];
  const correo = correoDeContacto(documentos[DOCUMENTOS.privacidad.es]);
  if (correo === null) {
    faltas.push(
      `${DOCUMENTOS.privacidad.es}.md: el último apartado no dice a qué correo escribir.`,
    );
  }
  for (const [nombre, texto] of Object.entries(documentos)) {
    const enUnRenglon = texto.replace(/\s+/g, ' ');
    const huecos = [...enUnRenglon.matchAll(new RegExp(HUECO, 'g'))].map(([hueco]) => hueco);
    for (const hueco of new Set(huecos)) faltas.push(`${nombre}.md: queda el hueco ${hueco}`);
    if (AVISOS_DE_BORRADOR.test(enUnRenglon)) {
      faltas.push(`${nombre}.md: todavía dice que es un borrador. Quítalo cuando esté revisado.`);
    }
    const veces = [...texto.matchAll(ACOMPANANTE)].length;
    if (veces > 0 && !conAcompanante) {
      faltas.push(`${nombre}.md: nombra el Acompañante (${veces}), y se publica apagado.`);
    }
    if (/qfaith/i.test(texto)) faltas.push(`${nombre}.md: sale el nombre interno del proyecto.`);
    if (correo !== null && !texto.includes(correo)) {
      faltas.push(`${nombre}.md: no dice el correo de la política, que es ${correo}`);
    }
  }
  return faltas;
}

// ── Las páginas ──────────────────────────────────────────────────────────

const colores = (tema) =>
  Object.entries({
    fondo: tema.fondo,
    tarjeta: tema.fondoElevado,
    texto: tema.textoPrincipal,
    secundario: tema.textoSecundario,
    acento: tema.acento,
    raya: tema.separador,
    cabecera: tema.tonos.marino.cabecera,
    'sobre-cabecera': tema.tonos.marino.sobre,
    aviso: tema.tintes.dorado.fondo,
    'sobre-aviso': tema.tintes.dorado.color,
  })
    .map(([nombre, valor]) => `--${nombre}:${valor}`)
    .join(';');

const estilo = ({ claro, oscuro, espaciado, radios }) => `
:root{${colores(claro)}}
@media (prefers-color-scheme:dark){:root{${colores(oscuro)}}}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%;text-size-adjust:100%}
body{margin:0;background:var(--fondo);color:var(--texto);font:1.0625rem/1.6 Inter,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;overflow-wrap:break-word}
header{background:var(--cabecera);color:var(--sobre-cabecera)}
header a{display:flex;align-items:center;gap:${espaciado.sm + espaciado.xs}px;max-width:46rem;min-height:4rem;margin:auto;padding:${espaciado.sm}px ${espaciado.ml}px;color:inherit;text-decoration:none;font:600 1.25rem/1.3 "Source Serif 4",Georgia,"Times New Roman",serif}
header svg{width:2.5rem;height:auto;flex:none}
main{max-width:46rem;margin:auto;padding:${espaciado.md}px ${espaciado.sm + espaciado.xs}px ${espaciado.xxl}px}
article{margin-bottom:${espaciado.lg}px;padding:${espaciado.ml}px;background:var(--tarjeta);border-radius:${radios.lg}px;scroll-margin-top:${espaciado.sm}px}
h1,h2,h3{line-height:1.25;text-wrap:balance}
h1,h2{font-family:"Source Serif 4",Georgia,"Times New Roman",serif}
h1{margin:${espaciado.sm}px 0 ${espaciado.md}px;font-size:1.875rem}
h2{margin:2.25rem 0 .75rem;font-size:1.375rem}
h3{margin:1.5rem 0 .25rem;font-size:1.0625rem}
p,ul,ol{margin:0 0 1rem}
ul,ol{padding-left:1.375rem}
li{margin-bottom:.375rem}
a{color:var(--acento);text-underline-offset:.15em}
a:focus-visible{outline:3px solid currentColor;outline-offset:3px;border-radius:4px}
.idioma a,nav a{display:inline-block;padding:.625rem 0}
.idioma{margin:0;text-align:right}
blockquote,.borrador{margin:0 0 1rem;padding:${espaciado.sm + espaciado.xs}px ${espaciado.md}px;background:var(--aviso);color:var(--sobre-aviso);border-radius:${radios.md}px}
blockquote p:last-child,.borrador p{margin:0}
.borrador{margin:0;border-radius:0;text-align:center;font-weight:600}
mark{background:var(--aviso);color:var(--sobre-aviso);border-radius:4px;padding:0 .2em}
table{width:100%;margin:0 0 1rem;border-collapse:collapse;font-size:.9375rem;line-height:1.5}
th,td{padding:.625rem .75rem .625rem 0;border-bottom:1px solid var(--raya);text-align:left;vertical-align:top}
th:last-child,td:last-child{padding-right:0}
thead th{color:var(--secundario)}
tbody th{font-weight:600}
nav{margin-top:2.25rem;padding-top:.5rem;border-top:1px solid var(--raya)}
nav ul{display:flex;flex-wrap:wrap;gap:0 1.25rem;margin:0;padding:0;list-style:none}
nav li{margin:0}
@media (max-width:23rem){
table,tbody,tr,tbody th,td{display:block}
thead{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
tr{padding:.625rem 0;border-bottom:1px solid var(--raya)}
tbody th,td{padding:.125rem 0;border:0}
td:not(:nth-child(2):last-child)::before{content:attr(data-columna) ": ";color:var(--secundario)}
}
@media (min-width:40rem){article{padding:${espaciado.xl}px ${espaciado.xxl}px}h1{font-size:2.25rem}}
@media print{header,nav,.idioma{display:none}article{padding:0}}
`;

/** Sin nada que se ejecute ni que se pida fuera, y dicho también al navegador. */
const SOLO_LO_DE_AQUI =
  "default-src 'none'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'";

const otrasPaginas = (idioma, actual) => {
  const { nombres, paginas } = TEXTOS[idioma];
  const enlaces = Object.entries(nombres)
    .filter(([pagina]) => pagina !== 'index' && pagina !== actual)
    .map(
      ([pagina, nombre]) => `<li><a href="${pagina}.html#${idioma}">${escapar(nombre)}</a></li>`,
    );
  return `<nav aria-label="${paginas}"><ul>${enlaces.join('')}</ul></nav>`;
};

function paginaEntera(pagina, cuerpos, { tema, simbolo, enBorrador }) {
  const titulo =
    pagina === 'index'
      ? MARCA
      : `${IDIOMAS.map((idioma) => TEXTOS[idioma].nombres[pagina]).join(' · ')} | ${MARCA}`;
  const mitades = IDIOMAS.map((idioma) => {
    const otro = IDIOMAS.find((uno) => uno !== idioma);
    return `<article id="${idioma}" lang="${idioma}">
<p class="idioma"><a href="#${otro}" lang="${otro}" hreflang="${otro}">${TEXTOS[otro].enElOtro}</a></p>
${cuerpos[idioma]}
${otrasPaginas(idioma, pagina)}
</article>`;
  });
  const aviso = `<div class="borrador">${IDIOMAS.map(
    (idioma) => `<p lang="${idioma}">${BORRADOR[idioma]}</p>`,
  ).join('')}</div>\n`;
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="${SOLO_LO_DE_AQUI}">
<meta name="referrer" content="no-referrer">
<meta name="color-scheme" content="light dark">
<meta name="theme-color" content="${tema.claro.tonos.marino.cabecera}" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="${tema.oscuro.tonos.marino.cabecera}" media="(prefers-color-scheme: dark)">
${enBorrador ? '<meta name="robots" content="noindex">\n' : ''}<title>${escapar(enBorrador ? `BORRADOR · ${titulo}` : titulo)}</title>
<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(simbolo)}">
<style>${estilo(tema)}</style>
</head>
<body>
${enBorrador ? aviso : ''}<header><a href="index.html">${simbolo.replace('<svg ', '<svg aria-hidden="true" ')}<span>${MARCA}</span></a></header>
<main>
${mitades.join('\n')}
</main>
</body>
</html>
`;
}

function cuerpoDeAyuda(idioma, { textos, temas, correo }) {
  const { ayuda } = textos;
  const { nombres, masSobrePrivacidad } = TEXTOS[idioma];
  const escrito = (texto) => {
    if (/\{\{/.test(texto)) throw new Error(`A este texto le falta un dato: «${texto}».`);
    return escapar(texto);
  };
  const porTemas = temas.map(({ id, preguntas }) => {
    const respuestas = preguntas.map((una) => {
      const { pregunta, respuesta, respuesta_conAcompanante: conEl } = ayuda.preguntas[una];
      const laSuya = textos.conAcompanante ? (conEl ?? respuesta) : respuesta;
      return `<h3>${escrito(pregunta)}</h3>\n<p>${escrito(laSuya)}</p>`;
    });
    const mas =
      id === 'privacidad'
        ? `\n<p>${escapar(masSobrePrivacidad)} <a href="privacidad.html#${idioma}">${escapar(nombres.privacidad.toLowerCase())}</a>.</p>`
        : '';
    return `<h2>${escrito(ayuda.temas[id])}</h2>\n${respuestas.join('\n')}${mas}`;
  });
  const { antes, peligro, persona, nadieLee } = ayuda.ahora;
  return `<h1>${escrito(ayuda.titulo)}</h1>
<h2>${escrito(ayuda.contacto.titulo)}</h2>
<p>${enLinea(correo ?? '[correo]')}</p>
<p>${escrito(ayuda.contacto.descripcion)}</p>
${porTemas.join('\n')}
<h2>${escrito(antes)}</h2>
<ul><li><strong>${escrito(peligro.titulo)}.</strong> ${escrito(peligro.texto)}</li>
<li><strong>${escrito(persona.titulo)}.</strong> ${escrito(persona.texto)}</li></ul>
<p>${escrito(nadieLee)}</p>`;
}

const cuerpoDeInicio = (idioma) => `<h1>${MARCA}</h1>
<p>${escapar(TEXTOS[idioma].presentacion)}</p>`;

/**
 * @param documentos el texto de cada archivo de `docs/legal`, sin su `.md`
 * @param ayuda por idioma, los textos de la Ayuda de la aplicación
 * @param temas qué preguntas salen y en qué orden: `temasDeAyuda`
 * @returns {Record<string, string>} el HTML de cada archivo
 */
export function crearPaginas({
  documentos,
  ayuda,
  temas,
  tema,
  simbolo,
  enBorrador = true,
  conAcompanante = false,
}) {
  const correo = correoDeContacto(documentos[DOCUMENTOS.privacidad.es]);
  const cuerpos = {
    index: (idioma) => cuerpoDeInicio(idioma),
    ayuda: (idioma) =>
      cuerpoDeAyuda(idioma, { textos: { ayuda: ayuda[idioma], conAcompanante }, temas, correo }),
  };
  for (const [pagina, archivos] of Object.entries(DOCUMENTOS)) {
    cuerpos[pagina] = (idioma) => {
      try {
        return aHtml(documentos[archivos[idioma]]);
      } catch (error) {
        throw new Error(`${archivos[idioma]}.md: ${error.message}`, { cause: error });
      }
    };
  }
  return Object.fromEntries(
    Object.entries(cuerpos).map(([pagina, cuerpo]) => [
      `${pagina}.html`,
      paginaEntera(pagina, Object.fromEntries(IDIOMAS.map((idioma) => [idioma, cuerpo(idioma)])), {
        tema,
        simbolo,
        enBorrador,
      }),
    ]),
  );
}

// ── Al ejecutarlo ────────────────────────────────────────────────────────

/** Lo que hace falta del proyecto, leído de donde está. */
export async function loDelProyecto({ conAcompanante = false, conPuertas = false } = {}) {
  const leer = (ruta) => readFileSync(join(RAIZ, ruta), 'utf8');
  // Node quita los tipos solo: ninguno de los dos importa nada.
  const cargar = (ruta) => import(pathToFileURL(join(RAIZ, ruta)).href);
  const { coloresClaro, coloresOscuro, espaciado, radios } = await cargar(
    'src/shared/theme/tokens.ts',
  );
  const { temasDeAyuda } = await cargar('src/modules/ayuda/models/ayuda.ts');
  return {
    documentos: Object.fromEntries(
      Object.values(DOCUMENTOS)
        .flatMap((archivos) => Object.values(archivos))
        .map((nombre) => [nombre, leer(`docs/legal/${nombre}.md`)]),
    ),
    ayuda: Object.fromEntries(
      IDIOMAS.map((idioma) => [
        idioma,
        JSON.parse(leer(`src/shared/i18n/locales/${idioma}.json`)).ayuda,
      ]),
    ),
    temas: temasDeAyuda(conAcompanante, conPuertas),
    tema: { claro: coloresClaro, oscuro: coloresOscuro, espaciado, radios },
    simbolo: leer('docs/diseno/marca/simbolo_claro.svg').trim(),
    conAcompanante,
  };
}

async function hacerlas() {
  const { values: opciones } = parseArgs({
    options: {
      'vista-previa': { type: 'boolean', default: false },
      'con-acompanante': { type: 'boolean', default: false },
      'con-google-y-apple': { type: 'boolean', default: false },
      salida: { type: 'string', default: join(RAIZ, 'paginas-web') },
    },
  });
  const enBorrador = opciones['vista-previa'];
  const conAcompanante = opciones['con-acompanante'];
  const proyecto = await loDelProyecto({
    conAcompanante,
    conPuertas: opciones['con-google-y-apple'],
  });
  const faltas = loQueFalta(proyecto.documentos, { conAcompanante });
  const carpeta = join(resolve(opciones.salida), enBorrador ? 'borrador' : 'para-publicar');

  if (faltas.length > 0) {
    console.log(`Para publicarlas falta:\n${faltas.map((una) => `  · ${una}`).join('\n')}\n`);
  }
  if (faltas.length > 0 && !enBorrador) {
    console.error(
      '✗ No se han hecho. Para verlas como borrador: npm run paginas -- --vista-previa',
    );
    if (existsSync(carpeta)) console.error(`! Las que hay en ${carpeta} son de otra vez.`);
    return 1;
  }

  const paginas = crearPaginas({ ...proyecto, enBorrador });
  mkdirSync(carpeta, { recursive: true });
  for (const [nombre, html] of Object.entries(paginas)) writeFileSync(join(carpeta, nombre), html);
  console.log(`✓ ${Object.keys(paginas).length} páginas en ${carpeta}`);
  if (enBorrador) console.log('  Son un borrador: no las subas.');
  else {
    console.log(`
Cuando estén subidas, estas son las variables de Expo, con tu dirección:
  EXPO_PUBLIC_URL_PRIVACIDAD    https://…/privacidad.html
  EXPO_PUBLIC_URL_CONDICIONES   https://…/condiciones.html
  EXPO_PUBLIC_CORREO_AYUDA      ${correoDeContacto(proyecto.documentos[DOCUMENTOS.privacidad.es])}`);
  }
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    process.exitCode = await hacerlas();
  } catch (error) {
    console.error(`✗ ${error.message}`);
    process.exitCode = 1;
  }
}
