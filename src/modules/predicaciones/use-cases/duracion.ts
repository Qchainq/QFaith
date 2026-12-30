// Cuánto dura lo que se va a decir.
//
// De cada bloque vale lo que se haya puesto. Donde no se ha puesto nada, se calcula por las
// palabras que tiene: es lo que se tarda en decirlas, no lo que se tarda en leerlas. El que es
// para leer el pasaje cuenta también lo que se tarda en leerlo, que es lo que dura.
import { pesoDe, claveDeCapitulo } from '@modules/planes/models/lectura';
import {
  MAXIMO_DE_MINUTOS,
  type Bloque,
  type Ensayo,
} from '@shared/services/contenido/predicacion';
import { sueltasDe } from '@shared/services/contenido/palabras';
import type { Referencia } from '@shared/services/contenido/referencia';

/** Hablando a otros, despacio y con sus silencios. */
export const PALABRAS_POR_MINUTO = 130;
/** Por término medio. Cuánto dura leer un pasaje se dice siempre con un «unos». */
const PALABRAS_POR_VERSICULO = 23;

export const contarPalabras = (texto: string): number => sueltasDe(texto).length;

const enDecirlas = (palabras: number): number => Math.round((palabras * 60) / PALABRAS_POR_MINUTO);

export const segundosDeHablar = (texto: string): number => enDecirlas(contarPalabras(texto));

/** Las que tiene un pasaje, más o menos: aquí no se sabe si está en el teléfono. */
function palabrasDelPasaje(pasaje: Referencia): number {
  const { libro, capitulo, versiculoInicio, versiculoFin } = pasaje;
  const elCapitulo = pesoDe(claveDeCapitulo(libro, capitulo)) * 10;
  if (versiculoInicio === null) return elCapitulo;
  const versiculos = Math.max(1, (versiculoFin ?? versiculoInicio) - versiculoInicio + 1);
  return Math.min(elCapitulo, versiculos * PALABRAS_POR_VERSICULO);
}

/** Lo que dura una parte sale de esto. */
export type LoQueDura = Pick<Bloque, 'clase' | 'minutos' | 'texto' | 'pasajes'>;

function palabrasDe({ clase, texto, pasajes }: LoQueDura): number {
  const escritas = contarPalabras(texto);
  if (clase !== 'lectura') return escritas;
  // Hay quien copia el pasaje debajo: sumarlos lo contaría dos veces.
  return Math.max(
    escritas,
    pasajes.reduce((suma, pasaje) => suma + palabrasDelPasaje(pasaje), 0),
  );
}

interface Duracion {
  readonly segundos: number;
  readonly calculada: boolean;
}

// Al escribir en un bloque los demás siguen siendo los mismos. Sin esto, cada letra volvería
// a contar las diez mil palabras de los otros treinta.
const yaMedidos = new WeakMap<object, Duracion>();

/** Lo previsto de un bloque, y si se ha puesto a mano o sale de lo escrito. */
export function duracionDe(bloque: LoQueDura): Duracion {
  const sabida = yaMedidos.get(bloque);
  if (sabida !== undefined) return sabida;
  const { minutos } = bloque;
  const duracion =
    minutos === null
      ? { segundos: enDecirlas(palabrasDe(bloque)), calculada: true }
      : { segundos: Math.round(minutos * 60), calculada: false };
  yaMedidos.set(bloque, duracion);
  return duracion;
}

/** Los minutos que se dicen: lo que pase de cero es al menos uno. */
export const enMinutos = (segundos: number): number =>
  segundos <= 0 ? 0 : Math.max(1, Math.round(segundos / 60));

export interface TiempoDelBosquejo {
  /** Lo que suman los bloques. */
  readonly van: number;
  /** Lo que se quería que durase, o `null` si no se ha dicho. */
  readonly previstos: number | null;
  /** Parte sale de contar palabras, y no de lo que se ha puesto. */
  readonly calculado: boolean;
}

/** «28 de 35 min». */
export function tiempoDelBosquejo(
  bloques: readonly Bloque[],
  previstos: number | null,
): TiempoDelBosquejo {
  const duraciones = bloques.map(duracionDe);
  return {
    van: enMinutos(duraciones.reduce((suma, { segundos }) => suma + segundos, 0)),
    previstos,
    calculado: duraciones.some(({ calculada, segundos }) => calculada && segundos > 0),
  };
}

/**
 * Reparte unos minutos según lo que pesa cada parte, sin que sobre ni falte ninguno.
 *
 * A cada una le toca al menos uno mientras haya para todas. Si hay más partes que minutos,
 * las que menos pesan se quedan sin poner (`null`).
 */
export function repartirMinutos(
  total: number | null,
  pesos: readonly number[],
): readonly (number | null)[] {
  if (total === null || total <= 0) return pesos.map(() => null);
  const porPeso = pesos
    .map((peso, i) => ({ peso, i }))
    .sort((a, b) => b.peso - a.peso || a.i - b.i);
  const caben = porPeso.slice(0, total);
  const suman = caben.reduce((suma, { peso }) => suma + peso, 0);
  // Uno para cada una, y lo que quede, según su peso.
  const porRepartir = total - caben.length;
  const partes = caben.map(({ peso, i }) => {
    const justo = suman === 0 ? 0 : (porRepartir * peso) / suman;
    return { i, minutos: 1 + Math.floor(justo), resto: justo - Math.floor(justo) };
  });
  const sobran = total - partes.reduce((suma, { minutos }) => suma + minutos, 0);
  const conResto = [...partes]
    .sort((a, b) => b.resto - a.resto || a.i - b.i)
    .map((parte, puesto) => ({ ...parte, minutos: parte.minutos + (puesto < sobran ? 1 : 0) }));
  const deCada = new Map(conResto.map(({ i, minutos }) => [i, minutos]));
  return pesos.map((_, i) => deCada.get(i) ?? null);
}

/**
 * Los bloques, con los minutos que se quieren repartidos entre ellos según lo que ya duran.
 * El que no tiene nada cuenta como uno del medio.
 */
export function repartirEntre(
  bloques: readonly Bloque[],
  minutos: number | null,
): readonly Bloque[] {
  const segundos = bloques.map((bloque) => duracionDe(bloque).segundos);
  const conAlgo = segundos.filter((uno) => uno > 0);
  const media =
    conAlgo.length === 0 ? 1 : conAlgo.reduce((suma, uno) => suma + uno, 0) / conAlgo.length;
  const reparto = repartirMinutos(
    minutos,
    segundos.map((uno) => uno || media),
  );
  return bloques.map((bloque, i) => ({ ...bloque, minutos: reparto[i] ?? null }));
}

/**
 * Los bloques, con lo que se tardó en el ensayo como lo previsto. Sin redondear: así suman lo
 * que duró, y no un minuto de más por cada parte corta.
 */
export function conLosTiemposDe(
  bloques: readonly Bloque[],
  { porBloque }: Pick<Ensayo, 'porBloque'>,
): readonly Bloque[] {
  const segundosDe = new Map(porBloque.map(({ id, segundos }) => [id, segundos]));
  return bloques.map((bloque) => {
    const segundos = segundosDe.get(bloque.id);
    // Por el que se pasó de largo no se sabe nada: se queda lo que tuviera.
    if (segundos === undefined || segundos === 0) return bloque;
    return { ...bloque, minutos: Math.min(segundos / 60, MAXIMO_DE_MINUTOS) };
  });
}

export interface ParteDelEnsayo {
  readonly bloque: Bloque;
  /** Lo que duró, o `null` si no se pasó por él. */
  readonly segundos: number | null;
}

/** Lo que duró cada parte. Sin decir si está bien o mal. */
export function compararEnsayo(
  bloques: readonly Bloque[],
  { porBloque }: Pick<Ensayo, 'porBloque'>,
): readonly ParteDelEnsayo[] {
  const segundosDe = new Map(porBloque.map(({ id, segundos }) => [id, segundos]));
  return bloques.map((bloque) => ({
    bloque,
    segundos: segundosDe.get(bloque.id) ?? null,
  }));
}
