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

// ── Lo que se leyó con otro reparto ──────────────────────────────────────

/** Un día leído entero, y los capítulos que se leyeron de verdad. */
export interface LoLeidoEnUnDia {
  readonly numero: number;
  readonly capitulos: readonly string[];
}

/**
 * Las lecturas, con las que ya se leyeron tal como se leyeron.
 *
 * En un teléfono se vuelve a repartir y en otro, sin red, se sigue leyendo con el reparto de
 * antes. Al juntarse, la lectura 1 está leída, pero ahora es Génesis 1–3 y allí solo era
 * Génesis 1. Darla por leída sería saltarse dos capítulos sin decírselo a nadie. Lo leído se
 * queda en su día con lo que se leyó, y los capítulos que faltan van detrás, cortados como
 * dice el reparto nuevo.
 *
 * `null` si no hay nada que acomodar. Los dos teléfonos llegan a lo mismo.
 */
export function acomodarLoLeido(parametros: {
  readonly lecturas: readonly string[];
  readonly orden: Orden;
  readonly leido: readonly LoLeidoEnUnDia[];
}): readonly string[] | null {
  const { lecturas, orden } = parametros;
  const porLectura = lecturas.map(capitulosDe);
  const sitio = new Map(porLectura.flat().map((clave, i) => [clave, i]));
  /** En el orden en que los da el reparto: cada camino por el suyo. */
  const enSitio = (capitulos: readonly string[]): readonly string[] =>
    enCaminos(
      [...new Set(capitulos)]
        .filter((clave) => sitio.has(clave))
        .sort((a, b) => (sitio.get(a) ?? 0) - (sitio.get(b) ?? 0)),
      orden,
    ).flat();

  const fijas = new Map<number, string>();
  for (const { numero, capitulos } of parametros.leido) {
    const suyos = enSitio(capitulos);
    if (suyos.length > 0) fijas.set(numero, escribirLectura(suyos));
  }
  if ([...fijas].every(([numero, lectura]) => lecturas[numero - 1] === lectura)) return null;

  const leidos = new Set([...fijas.values()].flatMap(capitulosDe));
  // Lo que se dejó atrás a propósito sigue atrás: va en los días sin leer de antes del último.
  const atras = new Set(
    enCaminos(porLectura.flat(), orden).flatMap((camino) =>
      camino.slice(
        0,
        camino.reduce((ultimo, clave, i) => (leidos.has(clave) ? i : ultimo), 0),
      ),
    ),
  );
  const sinLeer = (estaAtras: boolean): readonly string[] =>
    porLectura
      .map((capitulos) =>
        capitulos.filter((clave) => !leidos.has(clave) && atras.has(clave) === estaAtras),
      )
      .filter((capitulos) => capitulos.length > 0)
      .map(escribirLectura);

  const ultimo = Math.max(...fijas.keys());
  const huecos = ultimo - fijas.size;
  const deAtras = sinLeer(true);
  const enLosHuecos =
    huecos === 0 || huecos === deAtras.length
      ? deAtras
      : repartirDeNuevo({ lecturas: deAtras, orden, cuantas: huecos });
  const delante = sinLeer(false);
  // Sin bastante para llenarlos se quedaría un día sin nada, y no puede haberlo.
  if (enLosHuecos.length < huecos) return null;

  const porPoner = [...enLosHuecos];
  const hastaElUltimo = Array.from(
    { length: ultimo },
    (_, i) => fijas.get(i + 1) ?? porPoner.shift() ?? '',
  );
  return [...hastaElUltimo, ...porPoner, ...delante];
}

// ── De unas lecturas ya escritas ─────────────────────────────────────────

/** Qué se lee en unas lecturas. Las de un grupo llegan sin decir de qué tarjeta salieron. */
export function eleccionDeLecturas(lecturas: readonly string[]): Eleccion {
  const trozos = lecturas.flatMap(trozosDe);
  const eleccion = eleccionDeLibros(trozos.map(({ libro }) => libro));
  const capitulos = trozos.reduce((suma, { desde, hasta }) => suma + hasta - desde + 1, 0);
  // Los cuatro Evangelios, pero solo la Pasión, no son «los Evangelios».
  return capitulos < contarCapitulos(eleccion.libros) ? { ...eleccion, tipo: 'libros' } : eleccion;
}

/** Lo que una lectura lleva de un camino. */
export interface LibrosDeUnaLectura {
  readonly numero: number;
  /** En el orden en que se leen: la que acaba un libro y empieza otro es primero del que acaba. */
  readonly libros: readonly string[];
}

/**
 * De qué libros es cada lectura, para agruparlas. Cada camino por su lado: con un poco de cada
 * Testamento, la de hoy es de Génesis y también de Mateo, y se la busca por cualquiera.
 */
export function librosDeCadaCamino(
  lecturas: readonly string[],
  orden: Orden,
): readonly (readonly LibrosDeUnaLectura[])[] {
  const caminos: [LibrosDeUnaLectura[], LibrosDeUnaLectura[], LibrosDeUnaLectura[]] = [[], [], []];
  lecturas.forEach((lectura, i) => {
    const libros = trozosDe(lectura).map(({ libro }) => libro);
    caminos.forEach((camino, cual) => {
      const suyos = libros.filter((libro) => CAMINO_DE[orden](libro) === cual);
      if (suyos.length > 0) camino.push({ numero: i + 1, libros: suyos });
    });
  });
  return caminos.filter((camino) => camino.length > 0);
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
