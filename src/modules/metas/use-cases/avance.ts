// Cuánto lleva cada meta, contado con lo que hay.
//
// Todo son cuentas: ni lee ni guarda nada. Se vuelve a contar cada vez, y por eso marcar un
// hábito y ver la meta moverse es la misma cosa.
import type { Hecho } from '@modules/progreso/models/progreso';
import { moverDia } from '@shared/i18n/calendario';
import { diaDe } from '@shared/i18n/fechas';

import {
  EN_INICIO_COMO_MUCHO,
  seApuntaAMano,
  unaPorDia,
  type ContenidoMeta,
  type Marca,
  type Meta,
  type Ventana,
} from '../models/meta';

/** Con qué palabra se cuenta. */
export type Unidad = 'dias' | 'encuentros' | 'veces' | 'lecturas' | 'pasos';

export interface PlanQueSeSigue {
  readonly id: string;
  /** `null` si todavía no se sabe: no ha llegado al teléfono. */
  readonly nombre: string | null;
  readonly leidas: number;
  /** Cuántas tiene en total, o `null` si todavía no se sabe. */
  readonly lecturas: number | null;
  readonly terminadoEn: string | null;
}

export interface PredicacionQueSePrepara {
  readonly id: string;
  readonly titulo: string;
  readonly fecha: string | null;
  readonly pasos: readonly { readonly hecho: boolean }[];
}

/** Todo lo que hace falta para contar cualquiera. */
export interface LoQueHayHecho {
  readonly hoy: string;
  /** De `repositorioProgreso`: al menos los de los últimos treinta días. */
  readonly hechos: readonly Hecho[];
  /** Los días en que se dio por leído algún capítulo de la Biblia, sin plan. */
  readonly capitulos: readonly string[];
  /** El día de cada cita con alguien que ya pasó. Uno por cada vez. */
  readonly encuentros: readonly string[];
  readonly habitos: readonly { readonly id: string; readonly titulo: string }[];
  readonly planes: readonly PlanQueSeSigue[];
  readonly predicaciones: readonly PredicacionQueSePrepara[];
}

export interface Avance {
  readonly hecho: number;
  readonly cuanto: number;
  readonly unidad: Unidad;
  /** Ya está: lo que quería, o más. */
  readonly llego: boolean;
  /** Los días en que hubo algo dentro de lo que se cuenta, en orden y sin repetir. */
  readonly dias: readonly string[];
  /** Hoy ya hay algo. */
  readonly hoy: boolean;
}

export type EstadoDeMeta = 'enMarcha' | 'enPausa' | 'cumplida';

/** Una meta con lo que hace falta para enseñarla. */
export interface MetaContada {
  readonly meta: Meta;
  /** Cómo se llama lo suyo ahora, o vacío si no tiene nombre. */
  readonly nombre: string;
  readonly avance: Avance;
  readonly estado: EstadoDeMeta;
  readonly cumplidaEl: string | null;
  /** El día para el que es, si lo tiene. */
  readonly hasta: string | null;
  /** Ese día ya pasó y no llegó. No es un fallo: solo deja de salir en Inicio. */
  readonly pasoSuDia: boolean;
  /** El hábito, el plan o la predicación de la que era ya no está, o no se puede abrir. */
  readonly sinOrigen: boolean;
  /** Se puede poner en marcha otra vez. Una que ya llegó, no: para eso se le pide más. */
  readonly sePuedeRetomar: boolean;
}

const DIAS_ATRAS: Readonly<Record<Exclude<Ventana, 'total'>, number>> = { semana: 7, mes: 30 };

/** El primer día que cuenta, con hoy incluido. En total cuentan todos. */
export const desdeQueDia = (ventana: Ventana, hoy: string): string =>
  ventana === 'total' ? '' : moverDia(hoy, 1 - DIAS_ATRAS[ventana]);

const sinRepetir = (dias: readonly string[]): readonly string[] => [...new Set(dias)].sort();

/** Por día. A igual día, siempre en el mismo orden: dos teléfonos tienen que dejarlas igual. */
export const enOrden = (marcas: readonly Marca[]): Marca[] =>
  [...marcas].sort((a, b) => a.dia.localeCompare(b.dia) || a.id.localeCompare(b.id));

/** El día en que llegó, si es de las que se apuntan hasta un total. */
export function diaEnQueLlego({
  clase,
  ventana,
  cuanto,
  marcas,
}: Pick<ContenidoMeta, 'clase' | 'ventana' | 'cuanto' | 'marcas'>): string | null {
  if (clase !== 'propia' || ventana !== 'total') return null;
  return enOrden(marcas)[cuanto - 1]?.dia ?? null;
}

interface Cuenta {
  readonly dias: readonly string[];
  readonly hecho: number;
  readonly unidad: Unidad;
}

/** Los días en que hubo algo de una clase. Dos veces el mismo día es un día. */
const porDias = (dias: readonly string[]): Cuenta => {
  const distintos = sinRepetir(dias);
  return { dias: distintos, hecho: distintos.length, unidad: 'dias' };
};

const porVeces = (dias: readonly string[], unidad: 'encuentros' | 'veces'): Cuenta => ({
  dias: sinRepetir(dias),
  hecho: dias.length,
  unidad,
});

/** Las que se cuentan en una ventana de días, y las que se apuntan hasta un total. */
function contarDias(meta: ContenidoMeta, hay: LoQueHayHecho): Cuenta {
  const desde = desdeQueDia(meta.ventana, hay.hoy);
  // Un día que aún no ha llegado puede venir de un teléfono que ya está en mañana.
  const cuentan = (dias: readonly string[]) => dias.filter((dia) => dia >= desde && dia <= hay.hoy);
  const deLosHechos = (vale: (hecho: Hecho) => boolean) =>
    cuentan(hay.hechos.filter(vale).map(({ dia }) => dia));
  const apuntados = cuentan(meta.marcas.map(({ dia }) => dia));

  switch (meta.clase) {
    case 'leer':
      return porDias([...deLosHechos(({ que }) => que === 'lecturas'), ...cuentan(hay.capitulos)]);
    case 'diario':
      return porDias(deLosHechos(({ que }) => que === 'diario'));
    case 'habito':
      return porDias(deLosHechos(({ que, de }) => que === 'habitos' && de?.id === meta.de?.id));
    case 'personas':
      return porVeces([...cuentan(hay.encuentros), ...apuntados], 'encuentros');
    default:
      return unaPorDia(meta) ? porDias(apuntados) : porVeces(apuntados, 'veces');
  }
}

interface DeOtroSitio {
  readonly nombre: string;
  readonly hecho: number;
  readonly cuanto: number;
  readonly dias: readonly string[];
  readonly unidad: 'lecturas' | 'pasos';
  /** El día en que llegó. Vacío si ha llegado y no se sabe cuándo. */
  readonly llegoEl: string | null;
  readonly hasta: string | null;
}

function delPlan(meta: ContenidoMeta, hay: LoQueHayHecho): DeOtroSitio | null {
  const plan = hay.planes.find(({ id }) => id === meta.de?.id);
  if (plan === undefined) return null;
  const cuanto = plan.lecturas ?? meta.cuanto;
  const terminado = plan.terminadoEn !== null;
  return {
    nombre: plan.nombre ?? meta.titulo,
    // Un plan se puede dar por terminado sin haber marcado cada día.
    hecho: terminado ? cuanto : Math.min(plan.leidas, cuanto),
    cuanto,
    dias: sinRepetir(
      hay.hechos
        .filter(({ que, parteDe }) => que === 'lecturas' && parteDe === plan.id)
        .map(({ dia }) => dia),
    ),
    unidad: 'lecturas',
    llegoEl: terminado ? diaDe(plan.terminadoEn) : null,
    hasta: null,
  };
}

function deLaPredicacion(meta: ContenidoMeta, hay: LoQueHayHecho): DeOtroSitio | null {
  const predicacion = hay.predicaciones.find(({ id }) => id === meta.de?.id);
  if (predicacion === undefined) return null;
  const { titulo, pasos, fecha } = predicacion;
  const hecho = pasos.filter((paso) => paso.hecho).length;
  return {
    nombre: titulo,
    hecho,
    cuanto: pasos.length,
    // De un paso se sabe que está hecho, y no qué día se hizo.
    dias: [],
    unidad: 'pasos',
    llegoEl: pasos.length > 0 && hecho === pasos.length ? hay.hoy : null,
    hasta: fecha,
  };
}

const deDondeSale = (meta: ContenidoMeta, hay: LoQueHayHecho): DeOtroSitio | null => {
  if (meta.clase === 'plan') return delPlan(meta, hay);
  if (meta.clase === 'predicacion') return deLaPredicacion(meta, hay);
  return null;
};

/** Cuánto lleva una meta, a día de hoy. */
export function contarAvance(meta: ContenidoMeta, hay: LoQueHayHecho): Avance {
  const deFuera = deDondeSale(meta, hay);
  if (deFuera !== null) {
    const { hecho, cuanto, unidad, dias, llegoEl } = deFuera;
    return { hecho, cuanto, unidad, dias, llego: llegoEl !== null, hoy: dias.includes(hay.hoy) };
  }
  if (meta.clase === 'plan' || meta.clase === 'predicacion') {
    // Ya no está de dónde contarlo. Lo que se cumplió se cumplió.
    const llego = meta.cumplida !== null;
    const unidad = meta.clase === 'plan' ? 'lecturas' : 'pasos';
    const { cuanto } = meta;
    return { hecho: llego ? cuanto : 0, cuanto, unidad, dias: [], llego, hoy: false };
  }
  const { hecho, unidad, dias } = contarDias(meta, hay);
  return {
    hecho,
    cuanto: meta.cuanto,
    unidad,
    dias,
    llego: hecho >= meta.cuanto,
    hoy: dias.includes(hay.hoy),
  };
}

/** Cómo se llama ahora, por si se le ha cambiado el nombre a aquello de lo que es. */
const nombreDe = (meta: ContenidoMeta, hay: LoQueHayHecho): string =>
  (meta.clase === 'habito'
    ? hay.habitos.find(({ id }) => id === meta.de?.id)?.titulo
    : deDondeSale(meta, hay)?.nombre) ?? meta.titulo;

function faltaSuOrigen(meta: ContenidoMeta, hay: LoQueHayHecho): boolean {
  if (meta.clase === 'habito') return !hay.habitos.some(({ id }) => id === meta.de?.id);
  return (meta.clase === 'plan' || meta.clase === 'predicacion') && deDondeSale(meta, hay) === null;
}

/** Una meta con su avance, su nombre de ahora y cómo está. */
export function contarMeta(meta: Meta, hay: LoQueHayHecho): MetaContada {
  const deFuera = deDondeSale(meta, hay);
  const avance = contarAvance(meta, hay);
  // Las de una semana o un mes no acaban nunca: la semana que viene se sigue contando.
  const cumplidaEl = meta.cumplida ?? deFuera?.llegoEl ?? diaEnQueLlego(meta);
  const hasta = deFuera === null ? meta.hasta : deFuera.hasta;
  const estado = cumplidaEl !== null ? 'cumplida' : meta.pausada !== null ? 'enPausa' : 'enMarcha';
  return {
    meta,
    nombre: nombreDe(meta, hay),
    avance,
    estado,
    cumplidaEl,
    hasta,
    pasoSuDia: estado !== 'cumplida' && hasta !== null && hasta < hay.hoy,
    sinOrigen: faltaSuOrigen(meta, hay),
    sePuedeRetomar:
      estado === 'enPausa' ||
      (estado === 'cumplida' && !(meta.ventana === 'total' && avance.llego)),
  };
}

export interface MetasRepartidas {
  /** Como se fueron poniendo. Las que ya pasaron su día, detrás. */
  readonly enMarcha: readonly MetaContada[];
  /** Con lo último primero, igual que las cumplidas. */
  readonly enPausa: readonly MetaContada[];
  readonly cumplidas: readonly MetaContada[];
  /** Las que se ven en Inicio. */
  readonly enInicio: readonly MetaContada[];
}

const loUltimoPrimero = (uno: string | null, otro: string | null): number =>
  (otro ?? '').localeCompare(uno ?? '');

/** Cada una en su sitio, y siempre en el mismo orden: que no bailen al tocarlas. */
export function repartirMetas(metas: readonly Meta[], hay: LoQueHayHecho): MetasRepartidas {
  const contadas = [...metas]
    .sort((a, b) => a.creadoEn.localeCompare(b.creadoEn) || a.id.localeCompare(b.id))
    .map((meta) => contarMeta(meta, hay));
  const de = (estado: EstadoDeMeta) => contadas.filter((una) => una.estado === estado);
  const deAhora = de('enMarcha').filter(({ pasoSuDia }) => !pasoSuDia);
  return {
    enMarcha: [...deAhora, ...de('enMarcha').filter(({ pasoSuDia }) => pasoSuDia)],
    enPausa: de('enPausa').sort((a, b) => loUltimoPrimero(a.meta.pausada, b.meta.pausada)),
    cumplidas: de('cumplida').sort((a, b) => loUltimoPrimero(a.cumplidaEl, b.cumplidaEl)),
    enInicio: deAhora.filter(({ sinOrigen }) => !sinOrigen).slice(0, EN_INICIO_COMO_MUCHO),
  };
}

/** Las que han llegado y todavía no lo llevan escrito, con el día en que llegaron. */
export const porAnotar = ({
  cumplidas,
}: MetasRepartidas): readonly { readonly id: string; readonly dia: string }[] =>
  cumplidas.flatMap(({ meta, cumplidaEl }) =>
    meta.cumplida === null && cumplidaEl !== null ? [{ id: meta.id, dia: cumplidaEl }] : [],
  );

/** Se puede apuntar algo ahora mismo: es de las de a mano, y hoy no está ya apuntado. */
export const sePuedeApuntar = ({ meta, avance, estado }: MetaContada): boolean =>
  estado === 'enMarcha' && seApuntaAMano(meta.clase) && !(unaPorDia(meta) && avance.hoy);
