// Las formas de recorrer lo escrito: por tema, por fecha, por lo que se respondió y por los
// pasajes. Todas miran las mismas piezas, que ya vienen de lo último a lo primero, y ninguna
// abre nada, salvo la de hoy.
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

/** Sin tema, todo. */
export const delTema = (piezas: readonly Pieza[], tema: Tema | null): readonly Pieza[] =>
  tema === null ? piezas : piezas.filter(({ temas }) => temas.includes(tema));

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
  return meses < 24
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
 * Lo que se escribió este mismo día en otros años, de lo más cercano a lo más lejano.
 *
 * Lo que duele se queda en su sitio: nadie abre la aplicación para tropezarse con ello. Ni
 * una confesión, ni lo que pesaba, ni una petición de salud, ni lo que hable de una pérdida.
 * `loQueDice` abre el texto, y solo se le pide el de las que podrían enseñarse.
 */
export function comoHoy(
  piezas: readonly Pieza[],
  hoy: string,
  loQueDice: (pieza: Pieza) => string,
): readonly Pieza[] {
  return piezas.filter((pieza) => {
    const { dia, temas, registro } = pieza;
    if (dia === null || dia >= hoy || dia.slice(5) !== hoy.slice(5)) return false;
    const { entry_type: clase, category_code: categoria } = registro.metadatos;
    if (temas.includes('ansiedad') || clase === 'private_confession' || categoria === 'salud') {
      return false;
    }
    const dice = loQueDice(pieza);
    return !esDelicado(dice) && !hayCrisis(dice);
  });
}
