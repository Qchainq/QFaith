// Qué pasos tiene el camino de hoy.
//
// Se junta lo que la persona eligió —qué quiere en su camino, con cuánta calma, su plan de
// lectura, lo que hoy le importa, cómo ha dicho que está— con lo que hay de verdad. Lo que no
// hay no se rellena: el paso no está.
import type { Experiencia, PasoElegible, Ritmo } from '@modules/agenda/models/organizacion';
import { claveDe, type Renglon } from '@modules/agenda/models/renglon';
import { enMinutos } from '@modules/agenda/use-cases/organizar/ratos';
import { pasajeDelDia } from '@modules/biblia/models/versiculoDelDia';
import type { Meta } from '@modules/metas/models/meta';
import type { Avance } from '@modules/metas/use-cases/avance';
import { claveDeCapitulo, minutosDe, type PorDondeVa } from '@modules/planes/models/lectura';
import { acompanamientoDe, type EstadoPulso } from '@modules/pulso/models/pulso';
import { diaDeLaSemanaDe } from '@shared/i18n/calendario';
import type { Referencia } from '@shared/services/contenido/referencia';

import type { Andado } from '../models/andado';
import {
  claveDeComoEsta,
  estaPendiente,
  MAXIMO_DE_PASOS,
  minutosDelPaso,
  type Acompana,
  type AQuien,
  type Atiende,
  type CaminoDeHoy,
  type Cuida,
  type Lee,
  type Ora,
  type Paso,
  type Reflexiona,
} from '../models/camino';
import { minutosDeOrar, MOMENTOS_DE, temaDelDia } from '@modules/oracion/models/guiada';
import { esDe, esMetaElPlan, lasDeAhora, metaDelPaso } from './paraQueMeta';
import type { QuienesHoy } from './quienesHoy';

export interface LoQueHayHoy {
  readonly hoy: string;
  /** `HH:MM`. */
  readonly hora: string;
  /** Lo que quiere en su camino, y con cuánta calma. */
  readonly pasos: readonly PasoElegible[];
  readonly ritmo: Ritmo;
  /** Para qué le ayuda Inicio: decide qué va antes cuando no cabe todo. */
  readonly experiencia: Experiencia;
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
  /** A quien le toca, según cada cuánto quiso verse. */
  readonly leToca: AQuien | null;
  /** Las metas que tiene, como están guardadas. */
  readonly metas: readonly Meta[];
  /** Cómo va cada una, por su identificador. Por la que no esté no se propone nada: no se sabe. */
  readonly llevan: ReadonlyMap<string, Pick<Avance, 'hoy' | 'llego'>>;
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
      // De la que lleva su propio texto no se sabe cuánto es, y no se inventa. Un plan guiado sí
      // dice cuánto pide cada día.
      minutos: renglon.guiada ?? va?.minutos ?? 0,
      lecturaId: renglon.id,
      titulo: renglon.titulo,
      plan: renglon.deQue ?? '',
      pasaje: va?.pasaje ?? null,
      aMedias: va?.aMedias === true,
      guiada: renglon.guiada !== undefined,
      renglon,
    };
  }
  const pasaje = loQueSeLee(hay);
  return {
    que: 'lee',
    origen: 'pasaje',
    ...comun(hay, claveDeComoEsta('lee', hay.estado), hay.acompanado),
    minutos: minutosDelPasaje(pasaje),
    pasaje,
  };
}

// ── Orar y reflexionar ───────────────────────────────────────────────────

/** Lo que hoy se lee es un día guiado, que ya trae qué pensar y qué orar. */
const esUnDiaGuiado = (lee: Lee | undefined): boolean => lee?.origen === 'plan' && lee.guiada;

const orar = (hay: LoQueHayHoy, lee: Lee | undefined): Ora => ({
  que: 'ora',
  ...comun(
    hay,
    claveDeComoEsta('ora', hay.estado),
    // Con el día guiado ya se oró. Si ha dicho cómo está, queda orar por eso.
    hay.acompanado || (hay.estado === null && esUnDiaGuiado(lee) && lee?.hecho === true),
  ),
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

/** Por qué se propone algo, además de leer y orar. */
type Motivo =
  | 'yaVisto'
  | 'aSolas'
  | 'elegido'
  | 'meta'
  | 'leToca'
  | 'pideAtencion'
  | 'elegidoYHecho'
  | 'reflexiona';

interface Propuesto {
  readonly motivo: Motivo;
  readonly paso: Acompana | Atiende | Cuida | Reflexiona;
}

/**
 * Qué va antes, si no cabe todo. Lo que ya se anduvo se queda: si no, cada hora aparecería otro
 * por hacer. Después, una persona con quien se ve a solas y lo que eligió para hoy, siempre. En
 * lo demás manda para qué le ayuda Inicio: a quien cuida su relación con Dios, primero
 * reflexionar; a quien acompaña a otros, primero ellos; a quien lidera, primero lo que le espera.
 */
// prettier-ignore
const VA_ANTES: Readonly<Record<Experiencia, readonly Motivo[]>> = {
  espiritual:
    ['yaVisto', 'aSolas', 'elegido', 'meta', 'reflexiona', 'elegidoYHecho', 'leToca', 'pideAtencion'],
  discipulado:
    ['yaVisto', 'aSolas', 'elegido', 'meta', 'leToca', 'pideAtencion', 'elegidoYHecho', 'reflexiona'],
  liderazgo:
    ['yaVisto', 'aSolas', 'elegido', 'pideAtencion', 'meta', 'leToca', 'elegidoYHecho', 'reflexiona'],
};

const claveDeAtender = ({ aSolas }: QuienesHoy, renglon: Renglon): string =>
  `${aSolas.has(renglon.id) ? 'acompana' : 'atiende'}:${claveDe(renglon)}`;

function atenderlo(hay: LoQueHayHoy, renglon: Renglon): Acompana | Atiende {
  const { quienes, seNombran } = hay;
  const suyo = comun(hay, claveDeAtender(quienes, renglon), renglon.hecho === true);
  const persona = quienes.aSolas.get(renglon.id);
  return persona === undefined
    ? { que: 'atiende', ...suyo, renglon }
    : {
        que: 'acompana',
        ...suyo,
        persona,
        seNombra: seNombran,
        hora: renglon.hora,
        renglon,
      };
}

/** De la agenda de hoy, una sola cosa, y por qué esa. */
function deLaAgenda(hay: LoQueHayHoy): Propuesto | undefined {
  const { deHoy, importantes, quienes, hora, andado } = hay;
  const seAtiende = ({ de, cancelado }: Renglon): boolean =>
    !CON_SU_PASO.has(de) && cancelado !== true;
  const queda = (renglon: Renglon): boolean => renglon.hecho !== true && !haPasado(renglon, hora);
  const elegidos = importantes.filter(seAtiende);
  const todos = [...elegidos, ...deHoy.filter(seAtiende)];
  const vistos = [...andado.pasados, ...andado.saltados];

  const enOrden: readonly (readonly [Motivo, Renglon | undefined])[] = [
    ['yaVisto', todos.find((uno) => vistos.includes(claveDeAtender(quienes, uno)))],
    ['aSolas', deHoy.find((uno) => quienes.aSolas.has(uno.id) && seAtiende(uno) && queda(uno))],
    ['elegido', elegidos.find(queda)],
    ['pideAtencion', todos.find((uno) => pideAtencion(uno, quienes) && queda(uno))],
    // Lo que eligió y ya hizo se ve hecho. De lo demás que ya pasó no se dice nada.
    ['elegidoYHecho', elegidos.find(({ hecho }) => hecho === true)],
  ];
  for (const [motivo, renglon] of enOrden) {
    if (renglon !== undefined) return { motivo, paso: atenderlo(hay, renglon) };
  }
  return undefined;
}

// ── Sus metas ────────────────────────────────────────────────────────────

/** Cada día empieza por una distinta: si no, con varias, solo se propondría la primera. */
function porTurno(metas: readonly Meta[], hoy: string): readonly Meta[] {
  if (metas.length < 2) return metas;
  const turno = Math.round(Date.parse(hoy) / 86_400_000) % metas.length;
  return [...metas.slice(turno), ...metas.slice(0, turno)];
}

/**
 * Lo que hoy se puede hacer por esa meta. Nada si ya llegó esta semana, si hoy no toca, o si es
 * de leer, que tiene su paso.
 */
function pasoPara(
  meta: Meta,
  hay: LoQueHayHoy,
  reflexiona: Reflexiona | undefined,
): Propuesto['paso'] | undefined {
  const { deHoy, quienes, leToca, llevan, pasos } = hay;
  const lleva = llevan.get(meta.id);
  if (lleva?.llego === true && !lleva.hoy) return undefined;
  if (meta.clase === 'diario') return reflexiona;
  if (!pasos.includes('atiende')) return undefined;
  const suyo = deHoy.find((uno) => uno.cancelado !== true && esDe(uno, meta));
  if (suyo !== undefined) return atenderlo(hay, suyo);
  // Un hábito que hoy no toca no se pide. Y leer es lo primero del camino.
  if (meta.clase === 'habito' || meta.clase === 'leer' || meta.clase === 'plan') return undefined;
  // Con quien ya se ve hoy es con quien va a estar.
  if (meta.clase === 'personas' && quienes.conAlguien.size > 0) return undefined;
  if (lleva === undefined) return undefined;
  const { id, clase, porque } = meta;
  return {
    que: 'cuida',
    ...comun(hay, `cuida:${id}`, lleva.hoy),
    metaId: id,
    persona: clase === 'personas' ? leToca : null,
    porque,
  };
}

/** Lo que se apunta al pasar por esa persona. */
const DE_PERSONA = 'cuida:persona:';

const acercarse = (hay: LoQueHayHoy, persona: AQuien): Cuida => ({
  que: 'cuida',
  ...comun(hay, `${DE_PERSONA}${persona.id}`),
  metaId: null,
  persona,
  porque: '',
});

/** De quién era el paso por el que ya se pasó: al anotar la charla le toca a otra, y eso ya es mañana. */
export const conQuienYaSeEstuvo = ({ pasados }: Pick<Andado, 'pasados'>): string | null =>
  pasados.find((clave) => clave.startsWith(DE_PERSONA))?.slice(DE_PERSONA.length) ?? null;

// ── El camino ────────────────────────────────────────────────────────────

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

/** De cada clase, uno: dos cosas de la agenda ya es la agenda. */
const claseDe = (paso: Paso): string => ('renglon' in paso ? 'agenda' : paso.que);

/** Lo que acompaña a leer y orar, por su orden de importancia, hasta donde quepa. */
function loDemas(
  hay: LoQueHayHoy,
  caben: number,
  reflexiona: Reflexiona | undefined,
  /** Su lectura de hoy ya trae qué pensar: pedírselo otra vez sería repetir. */
  yaReflexiona: boolean,
): readonly Paso[] {
  const atiende = hay.pasos.includes('atiende');
  const deAgenda = atiende ? deLaAgenda(hay) : undefined;
  const deMetas = porTurno(hay.metas, hay.hoy).flatMap((meta): Propuesto[] => {
    const paso = pasoPara(meta, hay, reflexiona);
    return paso === undefined ? [] : [{ motivo: 'meta', paso }];
  });
  const vistos = [...hay.andado.pasados, ...hay.andado.saltados];
  const orden = VA_ANTES[hay.experiencia];
  const rango = ({ motivo, paso }: Propuesto): number =>
    orden.indexOf(vistos.includes(paso.clave) ? 'yaVisto' : motivo);
  const propuestos: readonly Propuesto[] = [
    ...(deAgenda === undefined ? [] : [deAgenda]),
    ...deMetas,
    ...(atiende && hay.leToca !== null
      ? [{ motivo: 'leToca' as const, paso: acercarse(hay, hay.leToca) }]
      : []),
    ...(reflexiona === undefined || (yaReflexiona && estaPendiente(reflexiona))
      ? []
      : [{ motivo: 'reflexiona' as const, paso: reflexiona }]),
  ];
  return [...propuestos]
    .sort((uno, otro) => rango(uno) - rango(otro))
    .reduce<readonly Paso[]>(
      (van, { paso }) =>
        van.length === caben || van.some((uno) => claseDe(uno) === claseDe(paso))
          ? van
          : [...van, paso],
      [],
    );
}

const EN_SU_ORDEN: readonly Paso['que'][] = [
  'lee',
  'ora',
  'acompana',
  'atiende',
  'cuida',
  'reflexiona',
];

/** Con menos de esto por delante, no hay antes otra cosa. */
const AL_CAER = 60;

/** Empieza enseguida. De un hábito, la hora es la de su aviso. */
const estaAlCaer = (paso: Paso, ahora: string): boolean => {
  if (!('renglon' in paso) || !estaPendiente(paso)) return false;
  const { de, hora } = paso.renglon;
  if (hora === null || de === 'habito') return false;
  const falta = enMinutos(hora) - enMinutos(ahora);
  return falta >= 0 && falta <= AL_CAER;
};

export function prepararCamino(todo: LoQueHayHoy): CaminoDeHoy {
  const hay = { ...todo, metas: lasDeAhora(todo.metas, todo.hoy) };
  const quiere = (cual: PasoElegible): boolean => hay.pasos.includes(cual);
  const lee = quiere('lee') ? leer(hay) : undefined;
  const ora = quiere('ora') ? orar(hay, lee) : undefined;
  const conDios = [lee, ora].filter((paso) => paso !== undefined);
  const reflexiona = quiere('reflexiona') ? reflexionar(hay, lee) : undefined;
  const puestos = [
    ...conDios,
    ...loDemas(hay, MAXIMO_DE_PASOS - conDios.length, reflexiona, esUnDiaGuiado(lee)),
  ]
    .sort((uno, otro) => EN_SU_ORDEN.indexOf(uno.que) - EN_SU_ORDEN.indexOf(otro.que))
    .map((paso): Paso => {
      const meta = metaDelPaso(paso, hay.metas, hay.quienes);
      return meta === undefined ? paso : { ...paso, meta };
    });
  const primero = puestos.find((paso) => estaAlCaer(paso, hay.hora));
  const pasos =
    primero === undefined ? puestos : [primero, ...puestos.filter((paso) => paso !== primero)];

  return {
    pasos,
    corre: primero !== undefined && pasos.length > 1,
    minutos: loQueLlevan(pasos),
    quedan: loQueLlevan(pasos.filter(estaPendiente)),
    empezado: pasos.some((paso) => !estaPendiente(paso)),
    acabado: pasos.length > 0 && (hay.andado.acabado || !pasos.some(estaPendiente)),
  };
}
