// Cómo se dice una meta, y cuánto lleva.
//
// Con palabras y contando lo hecho: «2 de 4 días». Nunca «0 de 4»: lo que aún no ha empezado,
// invita. Ni cuánto falta, ni si va bien o mal (invariante 12).
import type { TFunction } from 'i18next';

import { fechaLegible } from '@shared/i18n/fechas';

import { DE_QUE_ES, type ContenidoMeta, type FormularioMeta, type Ventana } from '../models/meta';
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

/** Hasta siete, con letras: «Cuatro días por semana». Así empieza una frase. */
const enLetras = (t: TFunction, cuanto: number): string =>
  cuanto >= 2 && cuanto <= 7 ? t(`metas.numeros.${cuanto}`) : String(cuanto);

/** «2 de 4 días», «Ya está: 4 de 4 días», «5 días; querías 4». */
export function fraseDeAvance(t: TFunction, avance: Avance, ventana: Ventana): string {
  const { hecho, cuanto, unidad, llego } = avance;
  if (cuanto === 0) return t('metas.sinPasos');
  if (hecho === 0) {
    const datos = { count: cuanto, cuantos: enLetras(t, cuanto) };
    if (unidad === 'lecturas' || unidad === 'pasos') return t(`metas.sinEmpezar.${unidad}`, datos);
    const deCuales = unidad === 'dias' ? 'dias' : 'veces';
    return t(`metas.sinEmpezar.${deCuales}.${ventana}`, datos);
  }
  if (hecho > cuanto) return t(`metas.deMas.${unidad}`, { count: hecho, cuanto });
  const lleva = t(`metas.lleva.${unidad}`, { count: cuanto, hecho });
  return llego ? t('metas.yaEsta', { lleva }) : lleva;
}

export interface FrasesDeMeta {
  /** «Leer la Biblia 4 días por semana». */
  readonly entera: string;
  /** «Leer la Biblia». */
  readonly nombre: string;
  /** «2 de 4 días». */
  readonly avance: string;
  /**
   * «En los últimos 7 días», «Para el 3 de agosto de 2026», «Cumplida el…». `null` si es en
   * total y no tiene día.
   */
  readonly cuando: string | null;
  /** Si lo suyo ya no está: «Ese hábito ya no está entre los tuyos». */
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
  return meta.ventana === 'total' ? null : t(`metas.ventanas.${meta.ventana}`);
}

/** Todo lo que se dice de una meta en marcha, en pausa o cumplida. */
export function frasesDeMeta(t: TFunction, idioma: string, contada: MetaContada): FrasesDeMeta {
  const { meta, avance, sinOrigen } = contada;
  const conSuNombre = { ...meta, titulo: contada.nombre };
  // El día va aparte, en `cuando`: dicho dos veces, sobra.
  const entera = fraseEntera(t, idioma, { ...conSuNombre, hasta: null });
  const lleva = fraseDeAvance(t, avance, meta.ventana);
  const cuando = cuandoEs(t, idioma, contada);
  const aviso = sinOrigen ? t(`metas.sinOrigen.${meta.clase}`) : null;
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
