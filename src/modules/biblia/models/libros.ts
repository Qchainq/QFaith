// Los libros que comparten las traducciones, con los capítulos de cada uno.
//
// Para entender un pasaje escrito fuera de la Biblia, en una oración o en un sermón, sin
// tener que pedir antes qué libros trae la traducción que se lee: se puede estar sin
// conexión, o no haber elegido ninguna. Son solo códigos y números, no texto.
const CAPITULOS = {
  ...{ GEN: 50, EXO: 40, LEV: 27, NUM: 36, DEU: 34, JOS: 24, JDG: 21, RUT: 4 },
  ...{ '1SA': 31, '2SA': 24, '1KI': 22, '2KI': 25, '1CH': 29, '2CH': 36, EZR: 10 },
  ...{ NEH: 13, EST: 10, JOB: 42, PSA: 150, PRO: 31, ECC: 12, SNG: 8, ISA: 66 },
  ...{ JER: 52, LAM: 5, EZK: 48, DAN: 12, HOS: 14, JOL: 3, AMO: 9, OBA: 1, JON: 4 },
  ...{ MIC: 7, NAM: 3, HAB: 3, ZEP: 3, HAG: 2, ZEC: 14, MAL: 4 },
  ...{ MAT: 28, MRK: 16, LUK: 24, JHN: 21, ACT: 28, ROM: 16, '1CO': 16, '2CO': 13 },
  ...{ GAL: 6, EPH: 6, PHP: 4, COL: 4, '1TH': 5, '2TH': 3, '1TI': 6, '2TI': 4 },
  ...{ TIT: 3, PHM: 1, HEB: 13, JAS: 5, '1PE': 5, '2PE': 3, '1JN': 5, '2JN': 1 },
  ...{ '3JN': 1, JUD: 1, REV: 22 },
};

export const LIBROS_COMUNES = Object.entries(CAPITULOS).map(([codigo, capitulos]) => ({
  codigo,
  /** El suyo lo pone el idioma de la persona. */
  nombre: codigo,
  capitulos,
}));

/**
 * En qué parte de la Biblia va cada libro, como las reúne cualquier índice. Sesenta y seis
 * seguidos no se buscan: se recorren.
 */
export const PARTES = {
  ley: ['GEN', 'EXO', 'LEV', 'NUM', 'DEU'],
  historia: [
    ...['JOS', 'JDG', 'RUT', '1SA', '2SA', '1KI', '2KI', '1CH', '2CH', 'EZR', 'NEH', 'EST'],
    'ACT',
  ],
  poesia: ['JOB', 'PSA', 'PRO', 'ECC', 'SNG'],
  profetasMayores: ['ISA', 'JER', 'LAM', 'EZK', 'DAN'],
  profetasMenores: [
    ...['HOS', 'JOL', 'AMO', 'OBA', 'JON', 'MIC', 'NAM', 'HAB', 'ZEP', 'HAG', 'ZEC', 'MAL'],
  ],
  evangelios: ['MAT', 'MRK', 'LUK', 'JHN'],
  cartasDePablo: [
    ...['ROM', '1CO', '2CO', 'GAL', 'EPH', 'PHP', 'COL', '1TH', '2TH', '1TI', '2TI', 'TIT'],
    'PHM',
  ],
  otrasCartas: ['HEB', 'JAS', '1PE', '2PE', '1JN', '2JN', '3JN', 'JUD'],
  profecia: ['REV'],
} as const;

export type ParteDeLaBiblia = keyof typeof PARTES | 'otros';

const PARTE_DE = new Map<string, ParteDeLaBiblia>(
  (Object.keys(PARTES) as (keyof typeof PARTES)[]).flatMap((parte) =>
    PARTES[parte].map((codigo) => [codigo, parte] as const),
  ),
);

/** Los de un testamento, por partes. En el orden en que los trae la traducción. */
export function porPartes<T extends { readonly codigo: string }>(
  libros: readonly T[],
): readonly { readonly parte: ParteDeLaBiblia; readonly libros: readonly T[] }[] {
  const partes = new Map<ParteDeLaBiblia, T[]>();
  for (const libro of libros) {
    // Una traducción puede traer alguno que las demás no traen.
    const parte = PARTE_DE.get(libro.codigo) ?? 'otros';
    const suyos = partes.get(parte);
    if (suyos === undefined) partes.set(parte, [libro]);
    else suyos.push(libro);
  }
  return [...partes].map(([parte, suyos]) => ({ parte, libros: suyos }));
}
