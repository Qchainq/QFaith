// Aprenderse un versículo tapando palabras: unas cuantas cada vez, hasta decirlo entero.
//
// No se guarda nada ni se puntúa. Cuántas veces ha hecho falta es de cada cual
// (invariante 12).
import { sueltasDe } from '@shared/services/contenido/palabras';

/** Un pedazo del versículo: una palabra, o lo que hay entre dos. */
export interface Pedazo {
  readonly texto: string;
  /** Cuál es, contando desde cero. `null` si no es una palabra: no se tapa. */
  readonly palabra: number | null;
}

/** En cuántas veces se tapa entero. Más serían demasiados toques, y menos, un salto. */
const VECES = 3;

/** Una por palabra como mucho: tapar otra vez y que no cambie nada parecería un fallo. */
export const vecesPara = (palabras: number): number => Math.min(VECES, palabras);

export function enPedazos(texto: string): readonly Pedazo[] {
  const pedazos: Pedazo[] = [];
  let por = 0;
  let palabra = 0;
  for (const { desde, hasta } of sueltasDe(texto)) {
    if (desde > por) pedazos.push({ texto: texto.slice(por, desde), palabra: null });
    pedazos.push({ texto: texto.slice(desde, hasta), palabra });
    palabra += 1;
    por = hasta;
  }
  if (por < texto.length) pedazos.push({ texto: texto.slice(por), palabra: null });
  return pedazos;
}

/**
 * Si una palabra está tapada cuando se lleva tapando `vez` veces.
 *
 * Salteadas, para que siempre quede cerca una de la que tirar. Y las mismas cada vez que se
 * empieza: al azar, volver a intentarlo sería empezar con otro distinto. La primera del
 * versículo es de las últimas en taparse, que es por la que se arranca.
 */
export function estaTapada(palabra: number, vez: number, palabras: number): boolean {
  const veces = vecesPara(palabras);
  return veces - 1 - (palabra % veces) < vez;
}
