// Qué pasos tiene el camino de hoy.
//
// Se junta lo que la persona eligió —qué quiere en su camino, con cuánta calma, su plan de
// lectura, lo que hoy le importa, cómo ha dicho que está— con lo que hay de verdad. Lo que no
// hay no se rellena: el paso no está.
import type { PasoElegible, Ritmo } from '@modules/agenda/models/organizacion';
import { claveDe, type Renglon } from '@modules/agenda/models/renglon';
import { pasajeDelDia } from '@modules/biblia/models/versiculoDelDia';
import type { Meta } from '@modules/metas/models/meta';
import { claveDeCapitulo, minutosDe, type PorDondeVa } from '@modules/planes/models/lectura';
import { acompanamientoDe, type EstadoPulso } from '@modules/pulso/models/pulso';
import { diaDeLaSemanaDe } from '@shared/i18n/calendario';
import type { Referencia } from '@shared/services/contenido/referencia';

import type { Andado } from '../models/andado';
import {
  estaPendiente,
  MAXIMO_DE_PASOS,
  minutosDelPaso,
  type Acompana,
  type Atiende,
  type CaminoDeHoy,
  type Lee,
  type Ora,
  type Paso,
  type Reflexiona,
} from '../models/camino';
import { minutosDeOrar, MOMENTOS_DE, temaDelDia } from '../models/oracion';
import { esMetaElPlan, esMetaEscribir, lasDeAhora, metaDelPaso } from './paraQueMeta';
import type { QuienesHoy } from './quienesHoy';

export interface LoQueHayHoy {
  readonly hoy: string;
  /** `HH:MM`. */
  readonly hora: string;
  /** Lo que quiere en su camino, y con cuánta calma. */
  readonly pasos: readonly PasoElegible[];
  readonly ritmo: Ritmo;
  /** La agenda de hoy, en su orden. */
  readonly deHoy: readonly Renglon[];
  /** Lo que eligió como lo más importante de hoy, por su orden. */
  readonly importantes: readonly Renglon[];
  /** Por qué capítulo se sigue cada lectura de sus planes. */
  readonly porDondeVan: ReadonlyMap<string, PorDondeVa>;
  /** Lo que ha respondido hoy al corazón. */
  readonly estado: EstadoPulso | null;
  /** Ya ha recorrido lo que se le preparó al responder: es la misma lectura y la misma oración. */
  readonly acompanado: boolean;
  readonly quienes: QuienesHoy;
  /** Las metas que tiene, como están guardadas. */
  readonly metas: readonly Meta[];
  /** Las personas salen en Inicio. */
  readonly seNombran: boolean;
  /** Ya ha escrito hoy una reflexión, aquí o en otro sitio. */
  readonly reflexionado: boolean;
  readonly andado: Andado;
}

// ── Leer ─────────────────────────────────────────────────────────────────

/** Leídos despacio, los versículos que caben en un minuto. */
const VERSICULOS_POR_MINUTO = 8;
/** Un capítulo más largo que esto no se propone: con poco rato, basta su pasaje. */
const LO_MAS_LARGO: Readonly<Record<Ritmo, number>> = { breve: 0, normal: 8, conCalma: 15 };

const minutosDelCapitulo = ({ libro, capitulo }: Referencia): number =>
  minutosDe([claveDeCapitulo(libro, capitulo)]);

export function minutosDelPasaje(pasaje: Referencia): number {
  const { versiculoInicio, versiculoFin } = pasaje;
  if (versiculoInicio === null) return minutosDelCapitulo(pasaje);
  const cuantos = (versiculoFin ?? versiculoInicio) - versiculoInicio + 1;
  return Math.max(1, Math.round(cuantos / VERSICULOS_POR_MINUTO));
}

/** El de hoy: el de cómo ha dicho que está o, si no lo ha dicho, el que todos tienen hoy. */
export const pasajeDeHoy = (hoy: string, estado: EstadoPulso | null): Referencia =>
  estado === null ? pasajeDelDia(hoy) : acompanamientoDe(estado).lectura;

/** El del día, dentro de su capítulo si hay tiempo. El de cómo está ya viene medido. */
function loQueSeLee({ hoy, estado, ritmo }: LoQueHayHoy): Referencia {
  const pasaje = pasajeDeHoy(hoy, estado);
  if (estado !== null || minutosDelCapitulo(pasaje) > LO_MAS_LARGO[ritmo]) return pasaje;
  return { ...pasaje, versiculoInicio: null, versiculoFin: null };
}

/**
 * La lectura de sus planes: una. Si hoy ya leyó alguna, esa, aunque siga otro plan; si no, la que
 * dejó a medias, la del plan que se ha puesto como meta o la primera.
 */
function lecturaDelPlan({ deHoy, porDondeVan, metas }: LoQueHayHoy): Renglon | undefined {
  const lecturas = deHoy.filter(({ de }) => de === 'lectura');
  return (
    lecturas.find(({ hecho }) => hecho === true) ??
    lecturas.find(({ id }) => porDondeVan.get(id)?.aMedias === true) ??
    lecturas.find(({ id }) => esMetaElPlan(metas, id)) ??
    lecturas[0]
  );
}

function leer(hay: LoQueHayHoy): Lee {
  const renglon = lecturaDelPlan(hay);
  if (renglon !== undefined) {
    const va = hay.porDondeVan.get(renglon.id);
    return {
      que: 'lee',
      origen: 'plan',
      ...comun(hay, `lee:${renglon.id}`, renglon.hecho === true),
      // De la que lleva su propio texto no se sabe cuánto es, y no se inventa.
      minutos: va?.minutos ?? 0,
      lecturaId: renglon.id,
      titulo: renglon.titulo,
      plan: renglon.deQue ?? '',
      pasaje: va?.pasaje ?? null,
      aMedias: va?.aMedias === true,
      renglon,
    };
  }
  const pasaje = loQueSeLee(hay);
  return {
    que: 'lee',
    origen: 'pasaje',
    ...comun(hay, deComoEsta('lee', hay), hay.acompanado),
    minutos: minutosDelPasaje(pasaje),
    pasaje,
  };
}

// ── Orar y reflexionar ───────────────────────────────────────────────────

const orar = (hay: LoQueHayHoy): Ora => ({
  que: 'ora',
  ...comun(hay, deComoEsta('ora', hay), hay.acompanado),
  minutos: minutosDeOrar(hay.ritmo),
  tema: hay.estado === null ? temaDelDia(diaDeLaSemanaDe(hay.hoy)) : 'comoEstas',
  momentos: MOMENTOS_DE[hay.ritmo],
  estado: hay.estado,
});

const MINUTOS_DE_REFLEXIONAR: Readonly<Record<Ritmo, number>> = {
  breve: 2,
  normal: 5,
  conCalma: 8,
};

const reflexionar = (hay: LoQueHayHoy, lee: Lee | undefined): Reflexiona => ({
  que: 'reflexiona',
  ...comun(hay, 'reflexiona', hay.reflexionado),
  minutos: MINUTOS_DE_REFLEXIONAR[hay.ritmo],
  // El de hoy, y no lo que lleve el plan: con tres capítulos delante no hay sitio para escribir.
  pasaje: pasajeDeHoy(hay.hoy, hay.estado),
  esElQueSeLee: lee?.origen === 'pasaje',
  soloUna: hay.ritmo === 'breve',
});

// ── Atender ──────────────────────────────────────────────────────────────

/** Ya tienen su paso. */
const CON_SU_PASO: ReadonlySet<Renglon['de']> = new Set(['lectura', 'oracion']);
const DE_LA_IGLESIA: ReadonlySet<Renglon['de']> = new Set(['iglesia', 'predicacion', 'ensenanza']);
const CORRE: ReadonlySet<Renglon['prioridad']> = new Set(['urgente', 'importante']);

/** Con la hora de acabar o, si no la dice, la de empezar. La vigilia de diez a dos dura hoy. */
const haPasado = ({ hora, horaFin }: Renglon, ahora: string): boolean => {
  if (hora === null) return false;
  if (horaFin !== null && horaFin < hora) return false;
  return (horaFin ?? hora) < ahora;
};

/** Una reunión, algo de la iglesia o una tarea que corre. No el dentista, ni un rato apartado. */
function pideAtencion({ de, id, ambito, bloque, prioridad }: Renglon, quienes: QuienesHoy) {
  if (DE_LA_IGLESIA.has(de)) return true;
  if (de === 'tarea') return CORRE.has(prioridad);
  return (
    de === 'cita' && bloque === undefined && (quienes.conAlguien.has(id) || ambito === 'ministerio')
  );
}

function atender(hay: LoQueHayHoy): Acompana | Atiende | undefined {
  const { deHoy, importantes, quienes, hora, andado } = hay;
  const deAtender = [...importantes, ...deHoy].filter(
    ({ de, cancelado }) => !CON_SU_PASO.has(de) && cancelado !== true,
  );
  const claveDelPaso = (renglon: Renglon): string =>
    `${quienes.aSolas.has(renglon.id) ? 'acompana' : 'atiende'}:${claveDe(renglon)}`;
  const yaVisto = (renglon: Renglon): boolean =>
    [...andado.pasados, ...andado.saltados].includes(claveDelPaso(renglon));
  const quedaPorHacer = (renglon: Renglon): boolean =>
    renglon.hecho !== true && !haPasado(renglon, hora);
  const deLasElegidas = importantes.filter(({ de }) => !CON_SU_PASO.has(de));

  const renglon =
    // El que ya se anduvo se queda: si no, cada hora aparecería uno nuevo por hacer.
    deAtender.find(yaVisto) ??
    deHoy.find(
      (uno) => quienes.aSolas.has(uno.id) && uno.cancelado !== true && quedaPorHacer(uno),
    ) ??
    deAtender.find((uno) => deLasElegidas.includes(uno) && quedaPorHacer(uno)) ??
    deAtender.find((uno) => pideAtencion(uno, quienes) && quedaPorHacer(uno)) ??
    // Lo que eligió y ya hizo se ve hecho. De lo demás que ya pasó no se dice nada.
    deAtender.find((uno) => deLasElegidas.includes(uno) && uno.hecho === true);
  if (renglon === undefined) return undefined;

  const suyo = comun(hay, claveDelPaso(renglon), renglon.hecho === true);
  const persona = quienes.aSolas.get(renglon.id);
  return persona === undefined
    ? { que: 'atiende', ...suyo, renglon }
    : {
        que: 'acompana',
        ...suyo,
        persona,
        seNombra: hay.seNombran,
        hora: renglon.hora,
        renglon,
      };
}

// ── El camino ────────────────────────────────────────────────────────────

/** Quien responde al corazón después de haber leído tiene otra lectura y otra oración. */
const deComoEsta = (que: 'lee' | 'ora', { estado }: LoQueHayHoy): string =>
  estado === null ? que : `${que}:${estado}`;

/** `deVerdad`: consta en su sitio, se haya pasado por aquí o no. */
function comun({ andado }: LoQueHayHoy, clave: string, deVerdad = false) {
  const hecho = deVerdad || andado.pasados.includes(clave);
  return { clave, hecho, saltado: !hecho && andado.saltados.includes(clave) };
}

/** Si de uno que queda por hacer no se sabe, tampoco se sabe de todos: decir menos engaña. */
const loQueLlevan = (pasos: readonly Paso[]): number =>
  pasos.some((paso) => estaPendiente(paso) && 'minutos' in paso && paso.minutos === 0)
    ? 0
    : pasos.reduce((suma, paso) => suma + minutosDelPaso(paso), 0);

/**
 * Si sobra uno cede reflexionar, que se puede escribir igual. A quien se ha puesto escribir como
 * meta, no: cede lo de hoy que ni ha elegido ni es verse a solas con alguien, y que sigue en «Tu
 * día en orden».
 */
function queCede(
  hay: LoQueHayHoy,
  atiende: Acompana | Atiende | undefined,
  reflexiona: Reflexiona | undefined,
): 'reflexiona' | 'atiende' {
  if (atiende?.que !== 'atiende' || reflexiona === undefined) return 'reflexiona';
  if (!esMetaEscribir(hay.metas) || !estaPendiente(atiende)) return 'reflexiona';
  const suya = claveDe(atiende.renglon);
  return hay.importantes.some((uno) => claveDe(uno) === suya) ? 'reflexiona' : 'atiende';
}

export function prepararCamino(todo: LoQueHayHoy): CaminoDeHoy {
  const hay = { ...todo, metas: lasDeAhora(todo.metas, todo.hoy) };
  const quiere = (cual: PasoElegible): boolean => hay.pasos.includes(cual);
  const lee = quiere('lee') ? leer(hay) : undefined;
  const ora = quiere('ora') ? orar(hay) : undefined;
  const atiende = quiere('atiende') ? atender(hay) : undefined;
  const reflexiona = quiere('reflexiona') ? reflexionar(hay, lee) : undefined;
  const todos = [lee, ora, atiende, reflexiona].filter((paso): paso is Paso => paso !== undefined);
  const cede = todos.length > MAXIMO_DE_PASOS ? queCede(hay, atiende, reflexiona) : null;
  const pasos = todos
    .filter(({ que }) => que !== cede)
    .map((paso): Paso => {
      const meta = metaDelPaso(paso, hay.metas, hay.quienes);
      return meta === undefined ? paso : { ...paso, meta };
    });

  return {
    pasos,
    minutos: loQueLlevan(pasos),
    quedan: loQueLlevan(pasos.filter(estaPendiente)),
    empezado: pasos.some((paso) => !estaPendiente(paso)),
    acabado: pasos.length > 0 && (hay.andado.acabado || !pasos.some(estaPendiente)),
  };
}
