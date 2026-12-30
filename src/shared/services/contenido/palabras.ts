// Comparar lo que se escribe en un buscador con lo que hay escrito.
//
// Sin tildes ni mayúsculas, y por el principio de cada palabra: «perd» encuentra
// «perdón» y no «esperdí». El servidor busca versículos con estas mismas reglas
// (migración 0025); si cambian aquí, cambian allí.

const TILDES = /[\u0300-\u036f]/g;
/**
 * Lo que separa palabras. Por exclusión y no con `\p{L}`, que el motor de los teléfonos
 * no admite en todas las versiones: así vale también lo escrito en griego o en hebreo.
 */
const SEPARADOR = '\\s!-/:-@\\[-`{-~¡¿«»“”‘’…–—·';
const ENTRE_PALABRAS = new RegExp(`[${SEPARADOR}]+`);
const UNA_PALABRA = new RegExp(`[^${SEPARADOR}]+`, 'g');
/** Entera, con lo que lleve por dentro: «God’s» es una, y para buscar son dos. */
const SUELTA = new RegExp(`[^${SEPARADOR}]+(?:['’-][^${SEPARADOR}]+)*`, 'g');

/** Sin tildes ni mayúsculas. */
export const igualar = (texto: string): string =>
  texto.toLowerCase().normalize('NFD').replace(TILDES, '');

/** Las palabras de un texto, listas para comparar. */
export const palabrasDe = (texto: string): readonly string[] =>
  igualar(texto)
    .split(ENTRE_PALABRAS)
    .filter((palabra) => palabra !== '');

/** Dónde empieza y acaba cada palabra al leerlas, sin las comas ni las comillas de alrededor. */
export const sueltasDe = (
  texto: string,
): readonly { readonly desde: number; readonly hasta: number }[] =>
  [...texto.matchAll(SUELTA)].map(({ 0: palabra, index }) => ({
    desde: index,
    hasta: index + palabra.length,
  }));

/** Un texto preparado para `tienePalabra`. Prepararlo una vez cuesta más que buscar cien. */
export const prepararTexto = (texto: string): string =>
  palabrasDe(texto)
    .map((palabra) => ` ${palabra}`)
    .join('');

/** Si alguna palabra empieza así. */
export const tienePalabra = (preparado: string, palabra: string): boolean =>
  preparado.includes(` ${palabra}`);

/** Un pedazo de texto, y si es de lo que se buscaba. */
export interface Trozo {
  readonly texto: string;
  readonly buscado: boolean;
}

const ANTES = 40;
const LARGO = 160;

/**
 * Lo que hay alrededor de la primera coincidencia, con las coincidencias señaladas. Sin
 * ninguna, el principio.
 *
 * Con `Infinity`, entero. Corta entre palabras: por letras partiría un emoji en dos.
 */
export function fragmento(
  texto: string,
  buscadas: readonly string[],
  largo: number = LARGO,
): readonly Trozo[] {
  const seguido = texto.replace(/\s+/g, ' ').trim();
  const palabras = [...seguido.matchAll(UNA_PALABRA)].map(({ 0: palabra, index }) => ({
    desde: index,
    hasta: index + palabra.length,
    buscada: buscadas.some((una) => igualar(palabra).startsWith(una)),
  }));

  const primera = palabras.find(({ buscada }) => buscada)?.desde ?? 0;
  // Si lo encontrado está al principio, se empieza por el principio.
  const inicio =
    primera <= ANTES || largo === Infinity
      ? 0
      : (palabras.find(({ desde }) => desde >= primera - ANTES)?.desde ?? 0);
  const fin =
    seguido.length - inicio <= largo
      ? seguido.length
      : (palabras.filter(({ hasta }) => hasta <= inicio + largo).at(-1)?.hasta ?? inicio + largo);

  const trozos: Trozo[] = [];
  let por = inicio;
  const anadir = (hasta: number, buscado: boolean): void => {
    if (hasta > por) trozos.push({ texto: seguido.slice(por, hasta), buscado });
    por = hasta;
  };
  if (inicio > 0) trozos.push({ texto: '…', buscado: false });
  for (const { desde, hasta, buscada } of palabras) {
    if (!buscada || desde < inicio || hasta > fin) continue;
    anadir(desde, false);
    anadir(hasta, true);
  }
  anadir(fin, false);
  if (fin < seguido.length) trozos.push({ texto: '…', buscado: false });
  return trozos;
}
