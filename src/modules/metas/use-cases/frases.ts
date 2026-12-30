// Cómo se dice una meta, y cuánto lleva.
//
// Con palabras y contando lo hecho: «2 de 4 días». Nunca «0 de 4»: lo que aún no ha empezado,
// invita. Ni cuánto falta, ni si va bien o mal (invariante 12).
import type { TFunction } from 'i18next';

import { fechaLegible } from '@shared/i18n/fechas';

import { DE_QUE_ES, type ContenidoMeta, type FormularioMeta } from '../models/meta';
import type { Avance, MetaContada } from './avance';

/** Lo que hace falta para decirla. Vale lo del formulario, a medio elegir. */
type QueEs = Pick<ContenidoMeta | FormularioMeta, 'clase' | 'titulo' | 'cuanto' | 'ventana'> &
  Pick<FormularioMeta, 'hasta'>;

/** «Leer la Biblia», o el nombre que tenga. */
export const nombreDeMeta = (
  t: TFunction,
  { clase, titulo }: Pick<QueEs, 'clase' | 'titulo'>,
): string => {
  const nombre = titulo.trim();
  if (nombre !== '') return nombre;
  return clase === null ? '' : t(`metas.clases.${clase}`);
};

/** «Leer la Biblia 4 días por semana». Vacía mientras no se ha elegido qué. */
export function fraseEntera(t: TFunction, idioma: string, meta: QueEs): string {
  const { clase, cuanto, ventana, hasta } = meta;
  const nombre = nombreDeMeta(t, meta);
  if (nombre === '' || clase === null) return '';
  const dicha = (): string => {
    if (clase === 'plan' || clase === 'predicacion') {
      return meta.titulo.trim() === '' ? nombre : t(`metas.frase.${clase}`, { nombre });
    }
    const enVeces = clase === 'personas' || ventana === 'total';
    const ritmo = t(`metas.ritmo.${enVeces ? 'veces' : 'dias'}.${ventana}`, { count: cuanto });
    // Un nombre que ha puesto alguien puede acabar de cualquier manera: la coma lo separa.
    const conSuNombre = clase === 'propia' || DE_QUE_ES[clase] !== undefined;
    return t(conSuNombre ? 'metas.frase.conNombre' : 'metas.frase.seguida', { nombre, ritmo });
  };
  return hasta === null
    ? dicha()
    : t('metas.frase.conDia', { meta: dicha(), dia: fechaLegible(hasta, idioma) });
}

/** Hasta siete, con letras: «Cuatro lecturas». Así empieza una frase. */
const enLetras = (t: TFunction, cuanto: number): string =>
  cuanto >= 2 && cuanto <= 7 ? t(`metas.numeros.${cuanto}`) : String(cuanto);

/** «2 de 4 días», «Ya está: 4 de 4 días», «5 días; querías 4», «Cuando quieras empezar». */
export function fraseDeAvance(t: TFunction, avance: Avance): string {
  const { hecho, cuanto, unidad, llego, tuvoAlgo } = avance;
  if (cuanto === 0) return t('metas.sinPasos');
  if (hecho === 0) {
    if (unidad === 'lecturas' || unidad === 'pasos') {
      return t(`metas.sinEmpezar.${unidad}`, { count: cuanto, cuantos: enLetras(t, cuanto) });
    }
    // Cuánto quiere no se repite: lo dice la meta, que va siempre delante.
    return t(tuvoAlgo ? 'metas.cuandoQuierasSeguir' : 'metas.cuandoQuieras');
  }
  if (hecho > cuanto) return t(`metas.deMas.${unidad}`, { count: hecho, cuanto });
  const lleva = t(`metas.lleva.${unidad}`, { count: cuanto, hecho });
  return llego ? t('metas.yaEsta', { lleva }) : lleva;
}

/**
 * Debajo de un anillo, donde no cabe una frase: «3 de 4», «Ya está», y «4 por semana» en la
 * que aún no ha empezado. Entero lo dice `paraOir`.
 */
export function fraseEnBreve(t: TFunction, { meta, avance, estado }: MetaContada): string {
  const { hecho, cuanto, unidad, llego } = avance;
  if (llego || estado === 'cumplida') return t('metas.breve.yaEsta');
  if (cuanto === 0) return t('metas.breve.sinPasos');
  if (hecho > 0) return t('metas.breve.lleva', { hecho, cuanto });
  return t(
    unidad === 'lecturas' || unidad === 'pasos'
      ? `metas.breve.sinEmpezar.${unidad}`
      : `metas.breve.sinEmpezar.${meta.ventana}`,
    { count: cuanto },
  );
}

/** Lo que lleva. La que alguien dio por cumplida sin contar nada ya no está por empezar. */
const loQueLleva = (t: TFunction, { avance, estado }: MetaContada): string =>
  avance.hecho === 0 && estado === 'cumplida' ? t('metas.breve.yaEsta') : fraseDeAvance(t, avance);

/** De lo que ya no está no hay nada que contar, ni se le puede decir que empiece. */
const nadaQueContar = ({ avance, estado, sinOrigen }: MetaContada): boolean =>
  sinOrigen && avance.hecho === 0 && estado !== 'cumplida';

export interface FrasesDeMeta {
  /** «Leer la Biblia 4 días por semana». */
  readonly entera: string;
  /** «Leer la Biblia». */
  readonly nombre: string;
  /** «2 de 4 días». `null` si lo suyo ya no está y no hay nada que contar: lo dice `aviso`. */
  readonly avance: string | null;
  /**
   * «En los últimos 7 días», «Para el 3 de agosto de 2026», «Cumplida el…». `null` si no tiene
   * día y es en total, o ya no hay de qué contar.
   */
  readonly cuando: string | null;
  /** Si lo suyo ya no está y no se ha cumplido: «Ese hábito ya no está entre los tuyos». */
  readonly aviso: string | null;
  /** Todo seguido, para el lector de pantalla. */
  readonly paraOir: string;
}

function cuandoEs(t: TFunction, idioma: string, contada: MetaContada): string | null {
  const { meta, estado, cumplidaEl, hasta, pasoSuDia } = contada;
  const conDia = (clave: string, dia: string): string =>
    t(clave, { dia: fechaLegible(dia, idioma) });
  if (cumplidaEl !== null) return conDia('metas.cumplidaEl', cumplidaEl);
  if (estado === 'enPausa' && meta.pausada !== null) {
    return conDia('metas.enPausaDesde', meta.pausada);
  }
  if (hasta !== null) return conDia(pasoSuDia ? 'metas.eraPara' : 'metas.paraEl', hasta);
  return meta.ventana === 'total' || nadaQueContar(contada)
    ? null
    : t(`metas.ventanas.${meta.ventana}`);
}

/** Todo lo que se dice de una meta en marcha, en pausa o cumplida. */
export function frasesDeMeta(t: TFunction, idioma: string, contada: MetaContada): FrasesDeMeta {
  const { meta, estado, sinOrigen } = contada;
  const conSuNombre = { ...meta, titulo: contada.nombre };
  // El día va aparte, en `cuando`: dicho dos veces, sobra.
  const entera = fraseEntera(t, idioma, { ...conSuNombre, hasta: null });
  const lleva = nadaQueContar(contada) ? null : loQueLleva(t, contada);
  const cuando = cuandoEs(t, idioma, contada);
  // En una cumplida ya da igual: se cumplió, y no hay que elegirle otro.
  const aviso = sinOrigen && estado !== 'cumplida' ? t(`metas.sinOrigen.${meta.clase}`) : null;
  return {
    entera,
    nombre: nombreDeMeta(t, conSuNombre),
    avance: lleva,
    cuando,
    aviso,
    paraOir: [entera, lleva, cuando, aviso]
      .flatMap((frase) => (frase === null ? [] : [frase.replace(/[.…]$/, '')]))
      .join('. '),
  };
}
