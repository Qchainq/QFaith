// Un bosquejo de varias páginas, en trozos.
//
// En una sola pieza de miles de puntos de alto, el teléfono puede dejar el texto en blanco.

/** Letras que lleva como mucho cada trozo: un par de pantallas. */
export const LO_QUE_CABE = 1_500;

/** Por sus líneas en blanco. Lo demás se queda como se escribió, también las sangrías. */
export const enTrozos = (texto: string): readonly string[] =>
  texto
    .split(/\n(?:[^\S\n]*\n)+/)
    .flatMap(partir)
    .filter((trozo) => trozo.trim() !== '');

function partir(entero: string): readonly string[] {
  const trozos: string[] = [];
  let resto = entero;
  while (resto.length > LO_QUE_CABE) {
    // Por el final de una línea; si no hay, entre dos palabras.
    const linea = resto.lastIndexOf('\n', LO_QUE_CABE);
    const corte = linea > 0 ? linea : resto.lastIndexOf(' ', LO_QUE_CABE);
    if (corte <= 0) break;
    trozos.push(resto.slice(0, corte));
    resto = resto.slice(corte + 1);
  }
  return [...trozos, resto];
}
