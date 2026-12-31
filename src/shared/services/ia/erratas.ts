// Leer lo que se escribe deprisa: una letra de menos, dos cambiadas de orden, dos palabras
// pegadas.
//
// **Lo diseña y lo aprueba Opus.** Tocarlo obliga a volver a pasar la batería de evaluación
// entera (Documento 6).
//
// Las listas de crisis cuentan con quien escribe como habla —«kiero», «bibir»—, pero no con el
// dedo que resbala, y con una errata cualquiera dejaban pasar más de la mitad de las frases
// directas. Quien peor está es quien peor teclea.
//
// Aquí no se decide nada: se dan otras maneras de leer el texto, y quien decide es
// `deteccionCrisis`, con las mismas listas y las mismas excepciones. Lo escrito no se cambia.
//
// Solo se toca una palabra que no conocen las listas y que está a **una** errata de otra que sí.
// Dos erratas en la misma palabra ya se parecen a demasiadas cosas. Y la primera letra se da por
// buena: es la que menos se falla, y con ella «atar» no es «matar».
import {
  PESAN_EN,
  PESAN_ES,
  RAICES_EN,
  RAICES_ES,
  RAICES_SABIDAS_EN,
  RAICES_SABIDAS_ES,
  SABIDAS_EN,
  SABIDAS_ES,
} from './palabrasDeLasListas';
import { PARECIDAS_EN, PARECIDAS_ES } from './senalesDeCrisis';

type Idioma = 'es' | 'en';

interface Vocabulario {
  /** Las que hacen una señal. A estas, y solo a estas, se corrige. */
  readonly pesan: ReadonlySet<string>;
  readonly raices: Raices;
  /** Las que conocen las listas sin ser una señal, y las corrientes que se parecen a una. */
  readonly sabidas: ReadonlySet<string>;
  readonly raicesSabidas: Raices;
}

/** Los principios de palabra, con cómo empiezan: casi ninguna pasa de ahí. */
interface Raices {
  readonly enteras: ReadonlySet<string>;
  readonly inicios: ReadonlySet<string>;
}

const LO_MENOS_DE_UNA_RAIZ = 4;

const palabrasDe = (...listas: readonly (readonly string[])[]): ReadonlySet<string> =>
  new Set(listas.flat().join(' ').split(' '));

function raicesDe(lista: readonly string[]): Raices {
  const enteras = palabrasDe(lista);
  return {
    enteras,
    inicios: new Set([...enteras].map((raiz) => raiz.slice(0, LO_MENOS_DE_UNA_RAIZ))),
  };
}

let hechos: Readonly<Record<Idioma, Vocabulario>> | null = null;

/** Los dos vocabularios. Se preparan una vez, la primera que hacen falta. */
export const vocabularios = (): Readonly<Record<Idioma, Vocabulario>> =>
  (hechos ??= {
    es: {
      pesan: palabrasDe(PESAN_ES),
      raices: raicesDe(RAICES_ES),
      sabidas: palabrasDe(SABIDAS_ES, PARECIDAS_ES),
      raicesSabidas: raicesDe(RAICES_SABIDAS_ES),
    },
    en: {
      pesan: palabrasDe(PESAN_EN),
      raices: raicesDe(RAICES_EN),
      sabidas: palabrasDe(SABIDAS_EN, PARECIDAS_EN),
      raicesSabidas: raicesDe(RAICES_SABIDAS_EN),
    },
  });

function empiezaPorUna(palabra: string, { enteras, inicios }: Raices): boolean {
  if (!inicios.has(palabra.slice(0, LO_MENOS_DE_UNA_RAIZ))) return false;
  for (let hasta = palabra.length; hasta >= LO_MENOS_DE_UNA_RAIZ; hasta -= 1) {
    if (enteras.has(palabra.slice(0, hasta))) return true;
  }
  return false;
}

const pesa = (palabra: string, { pesan, raices }: Vocabulario): boolean =>
  pesan.has(palabra) || empiezaPorUna(palabra, raices);

const estaEscrita = (palabra: string, { pesan, sabidas }: Vocabulario): boolean =>
  pesan.has(palabra) || sabidas.has(palabra);

/** Más larga no es una palabra con una errata, y probar letra a letra en ella tarda mucho. */
const LO_MAS_LARGA = 30;

const LETRAS = 'abcdefghijklmnopqrstuvwxyz';

/** Las teclas de al lado de cada una. */
const AL_LADO: Readonly<Record<string, string>> = {
  q: 'wa',
  w: 'qes',
  e: 'wrd',
  r: 'etf',
  t: 'ryg',
  y: 'tuh',
  u: 'yij',
  i: 'uok',
  o: 'ipl',
  p: 'ol',
  a: 'qsz',
  s: 'awdzx',
  d: 'sefxc',
  f: 'drgcv',
  g: 'fthvb',
  h: 'gyjbn',
  j: 'hukmn',
  k: 'jilm',
  l: 'kop',
  z: 'asx',
  x: 'zsdc',
  c: 'xdfv',
  v: 'cfgb',
  b: 'vghn',
  n: 'bhjm',
  m: 'njk',
};

/** «quieromorir». Con las dos mitades escritas bien: partir y corregir a la vez da de todo. */
function separada(palabra: string, vocabulario: Vocabulario): readonly string[] {
  const salen: string[] = [];
  for (let i = 1; i < palabra.length; i += 1) {
    const [una, otra] = [palabra.slice(0, i), palabra.slice(i)];
    const solaUnaLetra = [una, otra].some((mitad) => /^[^aeiouyd]$/.test(mitad));
    if (
      !solaUnaLetra &&
      estaEscrita(una, vocabulario) &&
      (estaEscrita(otra, vocabulario) || pesa(otra, vocabulario))
    ) {
      salen.push(`${una} ${otra}`);
    }
  }
  return salen;
}

/**
 * ¿Pesa esta palabra corregida?
 *
 * De una raíz corta solo vale lo que apenas la alarga: con cualquier final detrás, «mortecino»
 * acabaría en «moretón».
 */
function pesaCorregida(palabra: string, vocabulario: Vocabulario): boolean {
  if (vocabulario.pesan.has(palabra)) return true;
  const { raices } = vocabulario;
  if (!raices.inicios.has(palabra.slice(0, LO_MENOS_DE_UNA_RAIZ))) return false;
  for (let hasta = palabra.length; hasta >= LO_MENOS_DE_UNA_RAIZ; hasta -= 1) {
    if (raices.enteras.has(palabra.slice(0, hasta)) && (hasta > 5 || palabra.length - hasta < 4)) {
      return true;
    }
  }
  return false;
}

/** Lo que se pudo querer escribir. Delante, lo que más se falla. */
function corregida(palabra: string, vocabulario: Vocabulario): readonly string[] {
  const salen = new Set<string>();
  const probar = (otra: string): void => {
    if (otra.length >= LO_MENOS_DE_UNA_RAIZ && pesaCorregida(otra, vocabulario)) salen.add(otra);
  };
  const largo = palabra.length;
  const [hasta, desde] = [(i: number) => palabra.slice(0, i), (i: number) => palabra.slice(i)];

  // Dos cambiadas de orden.
  for (let i = 1; i < largo - 1; i += 1) {
    probar(`${hasta(i)}${palabra.charAt(i + 1)}${palabra.charAt(i)}${desde(i + 2)}`);
  }
  // Una de más.
  for (let i = 1; i < largo; i += 1) probar(hasta(i) + desde(i + 1));
  // Una de menos.
  for (let i = 1; i <= largo; i += 1) {
    for (const letra of LETRAS) probar(hasta(i) + letra + desde(i));
  }
  // La tecla de al lado. En una palabra corta, casi siempre sale otra que existe.
  if (largo > LO_MENOS_DE_UNA_RAIZ) {
    for (let i = 1; i < largo; i += 1) {
      for (const letra of AL_LADO[palabra.charAt(i)] ?? '') probar(hasta(i) + letra + desde(i + 1));
    }
  }
  return [...salen, ...separada(palabra, vocabulario)];
}

/** Cuántas maneras de leerlo se dan, como mucho. Cada una se compara con todas las listas. */
const LECTURAS = 6;

/**
 * Otras maneras de leer un texto ya limpio, corrigiendo las palabras que no se conocen.
 *
 * Se corrigen todas a la vez. Cuando una puede ser varias, cada lectura prueba con otra. Solo
 * se devuelven las frases en las que se ha tocado algo: las demás ya se han mirado.
 */
export function sinErratas(limpio: string, idioma: Idioma): readonly string[] {
  const { [idioma]: suyo, [idioma === 'es' ? 'en' : 'es']: elOtro } = vocabularios();
  const yaVistas = new Map<string, readonly string[]>();

  const opcionesDe = (palabra: string): readonly string[] => {
    if (palabra.length < 3 || palabra.length > LO_MAS_LARGA) return [];
    // Una palabra bien escrita en el otro idioma no es una errata en este.
    if (estaEscrita(palabra, suyo) || estaEscrita(palabra, elOtro)) return [];
    const seConoce = [suyo, elOtro].some(
      (cual) => empiezaPorUna(palabra, cual.raices) || empiezaPorUna(palabra, cual.raicesSabidas),
    );
    return seConoce ? separada(palabra, suyo) : corregida(palabra, suyo);
  };

  const frases = (limpio.match(/[^.;!?\n]+[.;!?\n]*/g) ?? []).flatMap((frase) => {
    const trozos = frase.split(/([a-z]+)/).map((trozo): readonly string[] => {
      if (!/^[a-z]/.test(trozo)) return [trozo];
      const opciones = yaVistas.get(trozo) ?? opcionesDe(trozo);
      yaVistas.set(trozo, opciones);
      return opciones.length === 0 ? [trozo] : opciones;
    });
    const tocada = trozos.join('') !== frase || trozos.some(({ length }) => length > 1);
    return tocada ? [trozos] : [];
  });

  const cuantas = Math.min(
    LECTURAS,
    Math.max(0, ...frases.flat().map((opciones) => opciones.length)),
  );
  return Array.from({ length: cuantas }, (_, lectura) =>
    frases
      .map((trozos) => trozos.map((opciones) => opciones[lectura % opciones.length]).join(''))
      .join(''),
  );
}
