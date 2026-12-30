// Lo que ocupa un texto en un renglón, antes de pintarlo.
//
// Contar letras y suponerles un ancho a todas falla justo con los nombres largos: en
// «Lamentaciones» casi todas son anchas, y en «1 Tesalonicenses», no. Con un ancho de más se
// encoge lo que cabía; con uno de menos, el número cae solo al renglón de abajo.
//
// Sale de los propios archivos de letra, en su peso de 600, que es el más ancho que se usa.
// Va en centésimas del tamaño y redondeado hacia arriba: si se equivoca, sobra sitio.

const ANCHOS = {
  /** Source Serif 4. */
  titular: {
    22: "'",
    24: ' ',
    32: 'j.,:;·¡!',
    34: 'il-',
    38: 'ft/',
    40: 'IJ()',
    44: '¿?',
    48: 'rs',
    50: 'z',
    54: 'ce',
    56: 'aS0123456789',
    58: 'g«»',
    60: 'ovxyZ',
    62: 'kqFL',
    64: 'bdpuEP',
    66: 'hnT',
    68: 'BCXY',
    72: 'ARV',
    74: 'GK',
    76: 'DNOQU',
    82: 'H',
    86: 'w',
    94: 'M',
    98: 'm',
    102: 'W',
  },
  /** Inter. */
  texto: {
    26: ' ',
    28: 'ijlI',
    32: '.,:·',
    34: ";¡!'",
    36: 't',
    38: '()/',
    40: 'fr',
    44: '1',
    48: '-',
    56: 's¿?',
    58: 'akxzJL7',
    60: 'cevyF',
    62: 'hnouE5',
    64: 'bdgpq23689«»',
    66: 'BPRSTZ0',
    68: '4',
    72: 'KXY',
    74: 'ACDUV',
    76: 'GHN',
    78: 'OQ',
    84: 'w',
    90: 'm',
    94: 'M',
    102: 'W',
  },
} as const;

type Familia = keyof typeof ANCHOS;

const tablaDe = (familia: Familia): ReadonlyMap<string, number> =>
  new Map(
    Object.entries(ANCHOS[familia]).flatMap(([ancho, letras]) =>
      [...letras].map((letra) => [letra, Number(ancho) / 100] as const),
    ),
  );
const TABLAS: Readonly<Record<Familia, ReadonlyMap<string, number>>> = {
  titular: tablaDe('titular'),
  texto: tablaDe('texto'),
};

/** Las de otros alfabetos, que una traducción puede traer: tirando a ancha. */
const DE_OTRA_LETRA = 0.8;
/** Los acentos van encima: no ocupan. */
const ACENTOS = /[\u0300-\u036f]/g;

/**
 * Cuánto ocupa en un solo renglón, en veces el tamaño de su letra: con 8 y una letra de 20,
 * ciento sesenta puntos.
 */
export function anchoEscrito(texto: string, familia: Familia = 'texto'): number {
  const tabla = TABLAS[familia];
  return [...texto.normalize('NFD').replace(ACENTOS, '')].reduce(
    (suma, letra) => suma + (tabla.get(letra) ?? DE_OTRA_LETRA),
    0,
  );
}

/** La letra más grande con la que cabe en un renglón de ese ancho. */
export const letraQueCabe = (texto: string, ancho: number, familia: Familia = 'texto'): number =>
  ancho / Math.max(0.1, anchoEscrito(texto, familia));
