// Repartir unos libros de la Biblia entre los días que se quieran.
//
// Se reparte por lo que se tarda en leer y no por el número de capítulos: con tres capítulos
// justos al día, uno tocaría el Salmo 117 y otro el 119. Un capítulo no se parte nunca.
//
// Todo es de cuentas, sin nada al azar: el mismo pedido da siempre lo mismo.
import {
  capituloDeClave,
  capitulosDe,
  claveDeCapitulo,
  escribirLectura,
  pesoDe,
  trozosDe,
} from './lectura';
import { PESOS } from './pesos';
import { ORDENES, type Eleccion, type Orden, type QueLeer } from './planPropio';

// ── Los libros ───────────────────────────────────────────────────────────

/** Los 66, en el orden de la Biblia. */
export const LIBROS_EN_ORDEN: readonly string[] = [...PESOS.keys()];

const PRIMERO_DEL_NUEVO = LIBROS_EN_ORDEN.indexOf('MAT');
const ANTIGUO = LIBROS_EN_ORDEN.slice(0, PRIMERO_DEL_NUEVO);
const NUEVO = LIBROS_EN_ORDEN.slice(PRIMERO_DEL_NUEVO);
const SALMOS_Y_PROVERBIOS = ['PSA', 'PRO'];

/** Qué libros son los de cada tarjeta. Los de «elegir libros» los dice la persona. */
export const LIBROS_DE: Readonly<Record<Exclude<QueLeer, 'libros'>, readonly string[]>> = {
  biblia: LIBROS_EN_ORDEN,
  nuevo: NUEVO,
  antiguo: ANTIGUO,
  evangelios: ['MAT', 'MRK', 'LUK', 'JHN'],
  salmosYProverbios: SALMOS_Y_PROVERBIOS,
};

/** En el orden de la Biblia y sin repetir, los haya marcado como los haya marcado. */
export const ponerEnOrden = (libros: readonly string[]): readonly string[] =>
  LIBROS_EN_ORDEN.filter((libro) => libros.includes(libro));

const capitulosDeLibros = (libros: readonly string[]): readonly string[] =>
  libros.flatMap((libro) =>
    Array.from({ length: PESOS.get(libro)?.length ?? 0 }, (_, i) => claveDeCapitulo(libro, i + 1)),
  );

export const contarCapitulos = (libros: readonly string[]): number =>
  capitulosDeLibros(ponerEnOrden(libros)).length;

const sonLosMismos = (unos: readonly string[], otros: readonly string[]): boolean =>
  unos.length === otros.length && unos.every((libro, i) => libro === otros[i]);

/** Lo elegido, con la tarjeta que le toca: los 27 del Nuevo marcados a mano son el Nuevo. */
export function eleccionDeLibros(libros: readonly string[]): Eleccion {
  const enOrden = ponerEnOrden(libros);
  const tipo = (Object.keys(LIBROS_DE) as (keyof typeof LIBROS_DE)[]).find((cual) =>
    sonLosMismos(LIBROS_DE[cual], enOrden),
  );
  return { tipo: tipo ?? 'libros', libros: enOrden };
}

// ── Los caminos ──────────────────────────────────────────────────────────

/** Por qué camino va un libro en cada orden. */
const CAMINO_DE: Readonly<Record<Orden, (libro: string) => number>> = {
  seguido: () => 0,
  antiguoYNuevo: (libro) => (NUEVO.includes(libro) ? 1 : 0),
  conSalmos: (libro) => {
    if (NUEVO.includes(libro)) return 2;
    return SALMOS_Y_PROVERBIOS.includes(libro) ? 1 : 0;
  },
};

/** Los capítulos, separados por el camino que siguen. Dentro de cada uno, como vienen. */
function enCaminos(capitulos: readonly string[], orden: Orden): readonly (readonly string[])[] {
  const caminos: [string[], string[], string[]] = [[], [], []];
  for (const clave of capitulos) {
    caminos[CAMINO_DE[orden](capituloDeClave(clave).libro)]?.push(clave);
  }
  return caminos.filter((camino) => camino.length > 0);
}

/**
 * Los órdenes que cambian algo con estos libros. El seguido, siempre.
 *
 * Con solo el Nuevo Testamento no hay dos que mezclar. Y del Antiguo, si solo se eligen los
 * Salmos, llevarlos aparte es lo mismo que mezclar los dos testamentos.
 */
export function ordenesPara(libros: readonly string[]): readonly Orden[] {
  const vistos = new Set<string>();
  return ORDENES.filter((orden) => {
    const suyos = enCaminos(
      libros.map((libro) => claveDeCapitulo(libro, 1)),
      orden,
    );
    const clave = JSON.stringify(suyos);
    if (orden !== 'seguido' && (suyos.length < 2 || vistos.has(clave))) return false;
    vistos.add(clave);
    return true;
  });
}

// ── El reparto ───────────────────────────────────────────────────────────

/**
 * Un camino que tiene al menos un capítulo para cada lectura.
 *
 * El corte de la lectura `k` es el capítulo que deja lo leído más cerca de `k` partes de `N`.
 */
function cortarSeguido(camino: readonly string[], cuantas: number): readonly (readonly string[])[] {
  const acumulado = [0];
  for (const clave of camino) acumulado.push((acumulado.at(-1) ?? 0) + pesoDe(clave));
  const total = acumulado.at(-1) ?? 0;
  const lejosDe = (corte: number, meta: number): number =>
    Math.abs((acumulado[corte] ?? Infinity) - meta);

  const partes: (readonly string[])[] = [];
  let desde = 0;
  for (let k = 1; k <= cuantas; k += 1) {
    // Que quede al menos uno para cada una de las que faltan.
    const tope = camino.length - (cuantas - k);
    let hasta = desde + 1;
    if (k === cuantas) hasta = camino.length;
    else {
      const meta = (total * k) / cuantas;
      while (hasta < tope && lejosDe(hasta + 1, meta) < lejosDe(hasta, meta)) hasta += 1;
    }
    partes.push(camino.slice(desde, hasta));
    desde = hasta;
  }
  return partes;
}

/**
 * Uno que no llega: el Nuevo tiene 260 capítulos y el año 365 días. Un capítulo cada vez, y
 * los días sin él, repartidos en vez de todos al final.
 */
function espaciar(camino: readonly string[], cuantas: number): readonly (readonly string[])[] {
  const partes: string[][] = Array.from({ length: cuantas }, () => []);
  camino.forEach((clave, i) => partes[Math.floor((i * cuantas) / camino.length)]?.push(clave));
  return partes;
}

function repartirCaminos(
  caminos: readonly (readonly string[])[],
  pedidas: number,
): readonly string[] {
  const cuantas = Math.min(Math.max(1, Math.round(pedidas)), topeDe(caminos));
  const porCamino = caminos.map((camino) =>
    camino.length >= cuantas ? cortarSeguido(camino, cuantas) : espaciar(camino, cuantas),
  );
  return Array.from({ length: cuantas }, (_, i) =>
    escribirLectura(porCamino.flatMap((partes) => partes[i] ?? [])),
  );
}

/** Con más, alguna se quedaría sin nada: el camino más largo es el que las llena todas. */
const topeDe = (caminos: readonly (readonly string[])[]): number =>
  Math.max(0, ...caminos.map(({ length }) => length));

/** Las lecturas que caben como mucho: ninguna puede llevar menos de un capítulo. */
export const maximoDeLecturas = (libros: readonly string[], orden: Orden): number =>
  topeDe(enCaminos(capitulosDeLibros(ponerEnOrden(libros)), orden));

/**
 * Reparte unos libros entre tantas lecturas: `GEN 1-3|MAT 1`, `GEN 4-6|MAT 2`…
 *
 * Si se piden más de las que caben, salen las que caben. Sin libros, ninguna.
 */
export function repartir(parametros: {
  readonly libros: readonly string[];
  readonly orden: Orden;
  readonly cuantas: number;
}): readonly string[] {
  const { libros, orden, cuantas } = parametros;
  return repartirCaminos(enCaminos(capitulosDeLibros(ponerEnOrden(libros)), orden), cuantas);
}

/**
 * Vuelve a repartir lo que queda de un plan, en más lecturas o en menos.
 *
 * Los capítulos son los mismos y en el mismo orden: solo cambia por dónde se corta.
 */
export const repartirDeNuevo = (parametros: {
  readonly lecturas: readonly string[];
  readonly orden: Orden;
  readonly cuantas: number;
}): readonly string[] =>
  repartirCaminos(
    enCaminos(parametros.lecturas.flatMap(capitulosDe), parametros.orden),
    parametros.cuantas,
  );

// ── De unas lecturas ya escritas ─────────────────────────────────────────

/** Qué se lee en unas lecturas. Las de un grupo llegan sin decir de qué tarjeta salieron. */
export function eleccionDeLecturas(lecturas: readonly string[]): Eleccion {
  const trozos = lecturas.flatMap(trozosDe);
  const eleccion = eleccionDeLibros(trozos.map(({ libro }) => libro));
  const capitulos = trozos.reduce((suma, { desde, hasta }) => suma + hasta - desde + 1, 0);
  // Los cuatro Evangelios, pero solo la Pasión, no son «los Evangelios».
  return capitulos < contarCapitulos(eleccion.libros) ? { ...eleccion, tipo: 'libros' } : eleccion;
}

/**
 * De qué libro es cada lectura, para agruparlas.
 *
 * Si se lleva más de un camino, el del más largo: es el único que está en todas. Una que
 * acaba un libro y empieza otro es del que acaba.
 */
export function libroDeCadaLectura(lecturas: readonly string[], orden: Orden): readonly string[] {
  const caminoDe = CAMINO_DE[orden];
  const cuantos = new Map<number, number>();
  for (const { libro, desde, hasta } of lecturas.flatMap(trozosDe)) {
    cuantos.set(caminoDe(libro), (cuantos.get(caminoDe(libro)) ?? 0) + hasta - desde + 1);
  }
  const [masLargo] = [...cuantos].sort(([, a], [, b]) => b - a)[0] ?? [];
  return lecturas.map((lectura) => {
    const trozos = trozosDe(lectura);
    const suyo = trozos.find(({ libro }) => caminoDe(libro) === masLargo) ?? trozos[0];
    return suyo?.libro ?? '';
  });
}

/** En qué orden están: el primero en el que cada camino va hacia delante. */
export function ordenDeLecturas(lecturas: readonly string[]): Orden {
  const sitio = new Map(capitulosDeLibros(LIBROS_EN_ORDEN).map((clave, i) => [clave, i]));
  const capitulos = lecturas.flatMap(capitulosDe);
  const haciaDelante = (camino: readonly string[]): boolean =>
    camino.every(
      (clave, i) => i === 0 || (sitio.get(clave) ?? 0) > (sitio.get(camino[i - 1] ?? '') ?? 0),
    );
  return ORDENES.find((orden) => enCaminos(capitulos, orden).every(haciaDelante)) ?? 'seguido';
}
