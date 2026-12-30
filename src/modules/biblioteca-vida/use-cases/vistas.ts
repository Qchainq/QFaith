// Las formas de recorrer lo escrito: por tema, por fecha, por lo que se respondió y por los
// pasajes. Todas miran las mismas piezas, que ya vienen de lo último a lo primero, y ninguna
// abre nada, salvo las que sacan algo sin que nadie lo busque.
//
// Se cuenta cuánto hay de algo para saber si merece la pena entrar. Nunca se compara una
// época con otra ni se dice qué falta.
import { diaDe } from '@shared/i18n/fechas';
import { claveDeReferencia, type Referencia } from '@shared/services/contenido/referencia';
import { hayCrisis } from '@shared/services/ia/deteccionCrisis';

import { TEMAS, type Pieza, type Tema } from '../models/biblioteca';
import { esDelicado } from './clasificador';

export interface TemaConTextos {
  readonly tema: Tema;
  readonly cuantos: number;
}

/** De qué se ha escrito, y cuánto. Primero de lo que más; de lo que no hay nada, nada. */
export function temasConTextos(piezas: readonly Pieza[]): readonly TemaConTextos[] {
  return TEMAS.map((tema) => ({ tema, cuantos: delTema(piezas, tema).length }))
    .filter(({ cuantos }) => cuantos > 0)
    .sort((a, b) => b.cuantos - a.cuantos);
}

export const delTema = (piezas: readonly Pieza[], tema: Tema): readonly Pieza[] =>
  piezas.filter(({ temas }) => temas.includes(tema));

/** De lo primero a lo último. Lo que no tiene fecha sigue al final: no se sabe dónde va. */
export const desdeElPrincipio = (piezas: readonly Pieza[]): readonly Pieza[] => [
  ...piezas.filter(({ dia }) => dia !== null).reverse(),
  ...piezas.filter(({ dia }) => dia === null),
];

/** Los meses en los que se escribió algo, `AAAA-MM`, del último al primero. */
export const mesesConTextos = (piezas: readonly Pieza[]): readonly string[] => [
  ...new Set(piezas.flatMap(({ dia }) => dia?.slice(0, 7) ?? [])),
];

/** Desde un mes hacia atrás, sin parar en él: un año entero se recorre bajando. */
export const desdeElMes = (piezas: readonly Pieza[], mes: string | null): readonly Pieza[] =>
  piezas.filter(({ dia }) => dia === null || (mes !== null && dia.slice(0, 7) <= mes));

/** Cuánto pasó, en lo que lo diría una persona. */
export interface Transcurrido {
  readonly unidad: 'dias' | 'semanas' | 'meses' | 'anos';
  readonly cuantos: number;
}

const DIA_MS = 86_400_000;

export function transcurrido(desde: string, hasta: string): Transcurrido {
  const dias = Math.max(0, Math.round((Date.parse(hasta) - Date.parse(desde)) / DIA_MS));
  if (dias < 14) return { unidad: 'dias', cuantos: dias };
  if (dias < 60) return { unidad: 'semanas', cuantos: Math.floor(dias / 7) };
  const [ano = 0, mes = 0, dia = 0] = desde.split('-').map(Number);
  const [otroAno = 0, otroMes = 0, otroDia = 0] = hasta.split('-').map(Number);
  const meses = (otroAno - ano) * 12 + otroMes - mes - (otroDia < dia ? 1 : 0);
  // Doce justos es un año; quince siguen siendo quince meses.
  return meses < 24 && meses !== 12
    ? { unidad: 'meses', cuantos: Math.max(1, meses) }
    : { unidad: 'anos', cuantos: Math.floor(meses / 12) };
}

/** Una petición y lo que vino después. */
export interface Respuesta {
  readonly peticion: Pieza;
  readonly pedidaEl: string;
  readonly respondidaEl: string;
  readonly paso: Transcurrido;
  /** Lo que se escribió de ella en el Memorial, si se escribió. */
  readonly recuerdo: Pieza | null;
}

/** De la última respondida a la primera. */
export function respuestas(piezas: readonly Pieza[]): readonly Respuesta[] {
  const recuerdoDe = new Map<unknown, Pieza>();
  for (const pieza of piezas) {
    if (pieza.origen === 'memorial') recuerdoDe.set(pieza.registro.metadatos.prayer_id, pieza);
  }
  return piezas
    .flatMap((peticion): readonly Respuesta[] => {
      const { answered_at: respondida } = peticion.registro.metadatos;
      if (peticion.origen !== 'oracion' || typeof respondida !== 'string') return [];
      if (peticion.dia === null) return [];
      const respondidaEl = diaDe(respondida);
      return [
        {
          peticion,
          pedidaEl: peticion.dia,
          respondidaEl,
          paso: transcurrido(peticion.dia, respondidaEl),
          recuerdo: recuerdoDe.get(peticion.id) ?? null,
        },
      ];
    })
    .sort((a, b) => b.respondidaEl.localeCompare(a.respondidaEl));
}

export interface PasajeQueVuelve {
  readonly clave: string;
  /** El capítulo, y el versículo si siempre es el mismo. */
  readonly pasaje: Referencia;
  readonly piezas: readonly Pieza[];
}

/**
 * Los que más se repiten en lo que alguien escribe. Por capítulos: quien vuelve a uno no
 * cita siempre las mismas líneas.
 */
export function pasajesQueVuelven(piezas: readonly Pieza[]): readonly PasajeQueVuelve[] {
  const capitulos = new Map<string, { exactos: Map<string, Referencia>; piezas: Set<Pieza> }>();
  for (const pieza of piezas) {
    for (const pasaje of pieza.pasajes) {
      const clave = `${pasaje.libro}:${pasaje.capitulo}`;
      const suyo = capitulos.get(clave) ?? { exactos: new Map(), piezas: new Set() };
      capitulos.set(clave, suyo);
      suyo.exactos.set(claveDeReferencia(pasaje), pasaje);
      suyo.piezas.add(pieza);
    }
  }
  return (
    [...capitulos]
      .map(([clave, { exactos, piezas: suyas }]): PasajeQueVuelve => {
        const [primero, ...otros] = [...exactos.values()] as [Referencia, ...Referencia[]];
        return {
          clave,
          pasaje:
            otros.length === 0
              ? primero
              : { ...primero, versiculoInicio: null, versiculoFin: null },
          piezas: [...suyas],
        };
      })
      // Con los mismos, primero el más reciente, que es como ya vienen.
      .sort((a, b) => b.piezas.length - a.piezas.length)
  );
}

/**
 * Si algo se le puede poner delante a quien no ha ido a buscarlo.
 *
 * Lo que duele se queda en su sitio: nadie abre la aplicación para tropezarse con ello. Ni una
 * confesión, ni lo que pesaba, ni una petición de salud, ni lo que hable de una pérdida. Tampoco
 * una petición que sigue esperando: verla de sopetón, con los años que lleva, puede doler más
 * que ninguna.
 *
 * `loQueDice` abre el texto, y solo se le pide el de las que podrían enseñarse.
 */
function sePuedeSacar(pieza: Pieza, loQueDice: (pieza: Pieza) => string): boolean {
  const { origen, temas, registro } = pieza;
  const {
    entry_type: clase,
    category_code: categoria,
    answered_at: respondida,
  } = registro.metadatos;
  if (temas.includes('ansiedad') || clase === 'private_confession' || categoria === 'salud') {
    return false;
  }
  if (origen === 'oracion' && typeof respondida !== 'string') return false;
  const dice = loQueDice(pieza);
  return !esDelicado(dice) && !hayCrisis(dice);
}

/** Lo que se escribió este mismo día en otros años, de lo más cercano a lo más lejano. */
export const comoHoy = (
  piezas: readonly Pieza[],
  hoy: string,
  loQueDice: (pieza: Pieza) => string,
): readonly Pieza[] =>
  piezas.filter(
    (pieza) =>
      pieza.dia !== null &&
      pieza.dia < hoy &&
      pieza.dia.slice(5) === hoy.slice(5) &&
      sePuedeSacar(pieza, loQueDice),
  );

/** Lo que se ve al entrar, para seguir por donde se iba. */
export const loUltimo = (piezas: readonly Pieza[]): readonly Pieza[] => piezas.slice(0, 5);

/** Antes de esto no se vuelve a algo: se acaba de escribir. */
const YA_ES_VOLVER = 28;
/** Menos que esto no es algo a lo que volver, sino un apunte. */
const HAY_QUE_LEER = 40;
/** Cada una hay que abrirla. Si ninguna de tantas vale, hoy no se enseña nada. */
const SE_MIRAN = 25;

/**
 * Algo de hace tiempo para volver a leer, cuando un día como hoy no hay nada: el primer año no
 * lo hay casi nunca. Es la misma todo el día y otra al siguiente, sin seguir ningún orden.
 */
export function paraVolver(
  piezas: readonly Pieza[],
  hoy: string,
  loQueDice: (pieza: Pieza) => string,
): Pieza | null {
  const elDia = Math.round(Date.parse(hoy) / DIA_MS);
  const yaSeVen = loUltimo(piezas).length;
  const deHaceTiempo = piezas
    .slice(yaSeVen)
    .filter(({ dia }) => dia !== null && elDia - Date.parse(dia) / DIA_MS >= YA_ES_VOLVER)
    // Los identificadores son al azar: ordenadas por él quedan barajadas, y siempre igual.
    .sort((a, b) => (a.id < b.id ? -1 : 1));
  for (let n = 0; n < Math.min(SE_MIRAN, deHaceTiempo.length); n += 1) {
    const pieza = deHaceTiempo[(elDia + n) % deHaceTiempo.length];
    if (
      pieza !== undefined &&
      sePuedeSacar(pieza, loQueDice) &&
      loQueDice(pieza).trim().length >= HAY_QUE_LEER
    ) {
      return pieza;
    }
  }
  return null;
}
