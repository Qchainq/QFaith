// Partir un bloque en varios, y volver a dejarlo como estaba.
//
// Quien pega diez páginas o viene de un bosquejo de una pieza no tiene que cortar y pegar
// cada parte. No se pierde ni una palabra: ni al partir, ni al deshacerlo después de haber
// seguido escribiendo.
import { esLoMismo } from '@shared/services/contenido/juntar';
import { MAXIMO_DE_BLOQUES, type Bloque } from '@shared/services/contenido/predicacion';
import { claveDeReferencia } from '@shared/services/contenido/referencia';

import { bloqueNuevo, type Bloques } from './bloques';
import { contarPalabras, repartirMinutos } from './duracion';

/** Un renglón corto al principio de una parte es su título: «II. Conoce a cada una». */
const TITULO_COMO_MUCHO = 80;

/** Lo que llevará cada uno. */
export interface Trozo {
  readonly titulo: string;
  readonly texto: string;
}

/** Por las líneas en blanco. Si no hay ninguna, por renglones. */
const parrafosDe = (texto: string): readonly string[] => {
  const porHuecos = texto.split(/\n(?:[^\S\n]*\n)+/);
  const trozos = porHuecos.length > 1 ? porHuecos : texto.split('\n');
  return trozos.map((uno) => uno.trim()).filter((uno) => uno !== '');
};

const pareceTitulo = (renglon: string): boolean =>
  renglon.length <= TITULO_COMO_MUCHO &&
  // Una frase entera no lo es, ni el primero de una lista.
  !/[.,;:!?…»"”)]$/.test(renglon.trim()) &&
  !/^\s*[-–—*•]/.test(renglon);

/** Los párrafos, y el que es solo un título, con lo que lleva debajo. */
function conSusTitulos(parrafos: readonly string[]): readonly Trozo[] {
  const trozos: Trozo[] = [];
  let suelto = '';
  parrafos.forEach((parrafo, i) => {
    const [primero = '', ...resto] = parrafo.split('\n');
    const texto = resto.join('\n').trim();
    if (suelto !== '') {
      trozos.push({ titulo: suelto, texto: parrafo });
      suelto = '';
    } else if (!pareceTitulo(primero)) trozos.push({ titulo: '', texto: parrafo });
    else if (texto !== '') trozos.push({ titulo: primero.trim(), texto });
    else if (i < parrafos.length - 1) suelto = primero.trim();
    else trozos.push({ titulo: '', texto: parrafo });
  });
  return trozos;
}

/** En cuántos bloques quedaría. Con uno no hay nada que partir. */
export const porParrafos = (texto: string): readonly Trozo[] => conSusTitulos(parrafosDe(texto));

/** Lo de antes y lo de después del cursor, sin partir una palabra. En una punta, `null`. */
export function porElCursor(texto: string, cursor: number): readonly [Trozo, Trozo] | null {
  const enMedioDeUna = /\S/.test(texto[cursor - 1] ?? ' ') && /\S/.test(texto[cursor] ?? ' ');
  const donde = enMedioDeUna ? texto.slice(0, cursor).search(/\S+$/) : cursor;
  const [antes, despues] = [texto.slice(0, donde).trimEnd(), texto.slice(donde).trimStart()];
  if (antes === '' || despues === '') return null;
  return [
    { titulo: '', texto: antes },
    { titulo: '', texto: despues },
  ];
}

/** Lo que hace falta para volver a juntarlo. */
export interface BloquePartido {
  /** Como estaba. */
  readonly entero: Bloque;
  /** En los que se partió, tal y como nacieron. */
  readonly partes: Bloques;
}

/** Los minutos que tuviera puestos, entre las partes y según lo que lleva cada una. */
function minutosDeCada(
  minutos: number | null,
  palabras: readonly number[],
): readonly (number | null)[] {
  if (minutos === null) return palabras.map(() => null);
  if (Number.isInteger(minutos) && minutos >= palabras.length) {
    return repartirMinutos(minutos, palabras);
  }
  const suman = palabras.reduce((suma, una) => suma + una, 0);
  // En segundos justos, y que sumen lo de antes.
  let van = 0;
  return palabras.map((una) => {
    const antes = Math.round((minutos * 60 * van) / suman);
    van += una;
    return (Math.round((minutos * 60 * van) / suman) - antes) / 60 || null;
  });
}

/** El primero sigue siendo él, con su identificador, sus pasajes y su título. */
export function partirBloque(
  bloques: Bloques,
  id: string,
  trozos: readonly Trozo[],
): { readonly bloques: Bloques; readonly partido: BloquePartido | null } {
  const entero = bloques.find((bloque) => bloque.id === id);
  const caben = MAXIMO_DE_BLOQUES - bloques.length + 1;
  if (entero === undefined || trozos.length < 2 || caben < 2) return { bloques, partido: null };
  // Lo que no quepa en bloques va junto en el último.
  const ultimo = trozos.slice(caben - 1);
  const quedan =
    trozos.length <= caben
      ? trozos
      : [...trozos.slice(0, caben - 1), { titulo: '', texto: ultimo.map(escrito).join('\n\n') }];
  const minutos = minutosDeCada(
    entero.minutos,
    quedan.map((uno) => contarPalabras(escrito(uno))),
  );
  const partes = quedan.map((trozo, i): Bloque => {
    const suyos = { minutos: minutos[i] ?? null };
    if (i > 0) {
      return bloqueNuevo(entero.clase, { ...trozo, ...suyos });
    }
    return entero.titulo.trim() === ''
      ? { ...entero, ...trozo, ...suyos }
      : { ...entero, texto: escrito(trozo), ...suyos };
  });
  return {
    bloques: bloques.flatMap((bloque) => (bloque === entero ? partes : [bloque])),
    partido: { entero, partes },
  };
}

const escrito = ({ titulo, texto }: Trozo): string =>
  [titulo, texto].filter((uno) => uno.trim() !== '').join('\n');

/**
 * Lo vuelve a juntar donde esté el primero que quede. Si no se han tocado, queda como estaba;
 * si se ha seguido escribiendo en ellos, con lo de ahora.
 */
export function juntarPartido(bloques: Bloques, { entero, partes }: BloquePartido): Bloques {
  const suyos = new Set(partes.map(({ id }) => id));
  const quedan = bloques.filter(({ id }) => suyos.has(id));
  const [primero] = quedan;
  if (primero === undefined) return bloques;
  const junto = esLoMismo(quedan, partes) ? entero : juntarVarios(entero, quedan);
  return bloques.flatMap((bloque) =>
    bloque === primero ? [junto] : suyos.has(bloque.id) ? [] : [bloque],
  );
}

function juntarVarios(entero: Bloque, quedan: Bloques): Bloque {
  const [primero, ...demas] = quedan;
  const conTitulo = entero.titulo.trim() !== '' && primero?.id === entero.id;
  const minutos = quedan.map((uno) => uno.minutos);
  return {
    ...entero,
    ...(conTitulo ? { titulo: primero.titulo } : {}),
    texto: [conTitulo ? primero.texto : escrito(primero ?? entero), ...demas.map(escrito)]
      .filter((uno) => uno.trim() !== '')
      .join('\n\n'),
    pasajes: [
      ...new Map(
        quedan.flatMap(({ pasajes }) => pasajes).map((uno) => [claveDeReferencia(uno), uno]),
      ).values(),
    ],
    minutos: minutos.includes(null)
      ? null
      : minutos.reduce<number>((suma, suyos) => suma + (suyos ?? 0), 0),
  };
}
