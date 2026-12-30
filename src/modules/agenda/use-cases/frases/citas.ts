// «Leer Juan 3:16 mañana» no es a las tres y dieciséis.
//
// Una cita de la Biblia se escribe igual que una hora. Antes de buscar cuándo es algo se
// tapan sus números, y así ninguna regla los lee; en el título salen como se escribieron.
import { LIBROS_COMUNES } from '@modules/biblia/models/libros';
import en from '@shared/i18n/locales/en.json';
import es from '@shared/i18n/locales/es.json';
import { igualar } from '@shared/services/contenido/palabras';

/** Ni una cifra ni una letra: no hay regla que lo busque. */
const TAPADO = '#';

/** Libros que se llaman como una persona: con Juan se puede quedar a las 5:30. */
const TAMBIEN_PERSONAS = new Set([
  ...['JOS', 'RUT', 'EZR', 'NEH', 'EST', 'JOB', 'ISA', 'JER', 'EZK', 'DAN', 'HOS', 'JOL'],
  ...['AMO', 'OBA', 'JON', 'MIC', 'NAM', 'HAB', 'ZEC', 'MAT', 'MRK', 'LUK', 'JHN', 'TIT'],
  ...['PHM', 'JAS', 'JUD'],
]);

/** De los que llevan número: Corintios, Tesalonicenses, Reyes y Crónicas. Pedro, no. */
const NUNCA_PERSONAS = /^[12](?:CO|TH|KI|CH)$/;

/** Parecen la abreviatura de un libro, y casi nunca lo son. */
const OTRA_COSA = new Set([
  // Días: «mar 7:30», «jue 10:30», «mie», «dom».
  ...['lun', 'mar', 'mie', 'jue', 'vie', 'sab', 'dom'],
  // A quién se va a ver, dónde, y en qué unidades.
  ...['dr', 'mr', 'mrs', 'ms', 'sr', 'jr', 'st', 'hr', 'hrs', 'hs', 'pm'],
  // Palabras y nombres del inglés.
  ...['son', 'jam', 'joe'],
]);

interface Nombre {
  readonly codigo: string;
  readonly capitulos: number;
  /** El de «1 Corintios», o vacío. */
  readonly numero: string;
  readonly palabra: string;
}

/** En los dos idiomas: quien tiene el teléfono en uno puede citar como lee en el otro. */
const NOMBRES: readonly Nombre[] = LIBROS_COMUNES.flatMap(({ codigo, capitulos }) =>
  [es.biblia, en.biblia]
    .flatMap(({ libros, alCitar }: Record<'libros' | 'alCitar', Record<string, string>>) => [
      libros[codigo],
      alCitar[codigo],
    ])
    .flatMap((nombre) => {
      if (nombre === undefined) return [];
      const palabras = igualar(nombre).split(' ');
      const [primera = ''] = palabras;
      const numero = /^\d$/.test(primera) ? primera : '';
      return [{ codigo, capitulos, numero, palabra: palabras[palabras.length - 1] ?? '' }];
    }),
);

const NUMERO_DEL_LIBRO: Readonly<Record<string, string>> = {
  ...{ i: '1', ii: '2', iii: '3' },
  ...{ primera: '1', segunda: '2', tercera: '3', first: '1', second: '2', third: '3' },
};

/** «jn», «mt», «hch»: sin vocales no es una palabra de las que van en una frase. */
const esSoloConsonantes = (corta: string, nombre: string): boolean => {
  if (!/^[bcdfghjklmnpqrstvwxyz]{2,3}$/.test(corta) || corta[0] !== nombre[0]) return false;
  let por = 0;
  for (const letra of nombre) if (letra === corta[por]) por += 1;
  return por === corta.length;
};

/** Con cuántas letras se reconoce el principio de un nombre. Con su número delante, menos. */
const LETRAS_DEL_PRINCIPIO = 3;

/** El libro que se nombra así y tiene ese capítulo, si lo hay: no existe Rut 10. */
function libroDe(numero: string, palabra: string, capitulo: number): Nombre | undefined {
  if (OTRA_COSA.has(palabra)) return undefined;
  const suNumero = NUMERO_DEL_LIBRO[numero] ?? numero;
  const valen = NOMBRES.filter(({ capitulos }) => capitulo >= 1 && capitulo <= capitulos);
  const entero = valen.find((uno) => uno.palabra === palabra && uno.numero === suNumero);
  if (entero !== undefined) return entero;
  // «Primera carta a los Corintios 13:15»: el número se ha quedado lejos.
  if (suNumero === '') {
    const sinNumero = valen.find((uno) => uno.palabra === palabra);
    if (sinNumero !== undefined && NUNCA_PERSONAS.test(sinNumero.codigo)) return sinNumero;
  }
  const letras = suNumero === '' ? LETRAS_DEL_PRINCIPIO : LETRAS_DEL_PRINCIPIO - 1;
  return valen.find(
    (uno) =>
      uno.numero === suNumero &&
      ((palabra.length >= letras && uno.palabra.startsWith(palabra)) ||
        esSoloConsonantes(palabra, uno.palabra)),
  );
}

const LIBRO =
  '((?:[123] ?|(?:i{1,3}|primera|segunda|tercera|first|second|third) )(?:de |a )?)?([a-z]+)';
const TRAS_UN_LIBRO = new RegExp(`(^|[^a-z0-9])${LIBRO}\\.? $`);
/** Lo que dice que eran horas aunque delante haya un nombre. */
const SON_HORAS =
  '(?!\\d)(?!\\s?(?:[ap]\\.?\\s?m\\b|h\\b|hs\\b|hrs\\b)|\\s+(?:de|por|en) la (?:manana|tarde|noche|madrugada)\\b| in the | at night)';
const VERSICULOS = '\\d{1,3}:\\d{1,3}(?:\\s?[-–]\\s?\\d{1,3}(?::\\d{1,3})?)?';

/** «Juan 3:16», «1 Co 13:4-7», «Sal. 23:10 y 24:10». */
const CON_VERSICULO = new RegExp(
  `(^|[^a-z0-9])${LIBRO}\\.? (${VERSICULOS}(?:(?:;| y| and) ${VERSICULOS})*)${SON_HORAS}`,
  'g',
);
/** «Leer Hechos de 2 a 4»: leyendo son capítulos. «Clase de Hebreos de 7 a 9» son horas. */
const DE_CAPITULOS = new RegExp(
  `(\\b(?:leer|leo|lectura|memorizar|read|reading|memorize)\\b[^\\n]*? )${LIBRO}\\.? ` +
    `((?:de|del|from) \\d{1,3} (?:al?|to) \\d{1,3})${SON_HORAS}`,
  'g',
);

/** «Con Juan», «a Marcos», «con Ana y Daniel»: es con quién, y no qué se lee. */
const CON_ALGUIEN = /\b(?:con|a|para|with|to|for|call|meet|see|visit)(?: [a-z]+(?:,| y| and))* $/;

function esDePersona({ codigo, numero }: Nombre, antes: string, pasaje: string): boolean {
  if (numero !== '' || !TAMBIEN_PERSONAS.has(codigo) || !CON_ALGUIEN.test(antes)) return false;
  // A nadie se le cita a las 3:16.
  const [, hora, minuto] = /(\d+):(\d+)/.exec(pasaje) ?? [];
  return hora === undefined || (Number(hora) < 24 && Number(minuto) % 5 === 0);
}

/** «Predicar Juan 3» es el evangelio, y «vacaciones Juan 10 - 14 de julio», las suyas. */
const SE_ESTUDIA =
  /(?:^|\b(?:predic|preach|lee|lect|read|estudi|stud|mensaje|message|serm|serie|clase|class|leccion|lesson|evangelio|gospel|ensen|teach|tema|topic|devocion|devotion|reflexion|exposicion)[a-z]*(?: (?:de|del|en|sobre|la|el|san|segun|of|on|in|the|from))* )$/;

/** «Romanos 8 - 20 de marzo»: ese ocho es un capítulo, y no desde qué día. */
export function esCapitulo(antes: string, numero: number): boolean {
  const nombrado = TRAS_UN_LIBRO.exec(antes);
  if (nombrado === null) return false;
  const [, borde = '', cual = '', palabra = ''] = nombrado;
  const libro = libroDe(cual.replace(/(?: ?(?:de|a))? ?$/, ''), palabra, numero);
  if (libro === undefined) return false;
  const delante = antes.slice(0, nombrado.index + borde.length);
  return cual !== '' || !TAMBIEN_PERSONAS.has(libro.codigo) || SE_ESTUDIA.test(delante);
}

/** La frase con los números de sus citas tapados, y del mismo largo. */
export function taparCitas(plana: string): string {
  const tapar = (
    todo: string,
    delante: string,
    numero: string | undefined,
    palabra: string,
    pasaje: string,
    donde: number,
  ): string => {
    const capitulo = Number(/\d+/.exec(pasaje)?.[0]);
    const cual = (numero ?? '').replace(/(?: ?(?:de|a))? ?$/, '');
    const libro = libroDe(cual, palabra, capitulo);
    if (libro === undefined) return todo;
    if (esDePersona(libro, plana.slice(0, donde) + delante, pasaje)) return todo;
    return todo.slice(0, -pasaje.length) + pasaje.replace(/\d/g, TAPADO);
  };
  return plana.replace(CON_VERSICULO, tapar).replace(DE_CAPITULOS, tapar);
}
