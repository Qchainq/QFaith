// Preparar un día en dos minutos: cómo viene, lo que quedó del anterior y lo que más importa.
//
// Se hace de noche, con la cabeza cansada. Por eso cada cosa se calcula entera antes de
// enseñarla: a qué hora se empieza, a qué hora hay que salir, qué se pisa y dónde queda sitio.
import { moverDia } from '@shared/i18n/calendario';
import type { Prioridad } from '@shared/services/contenido/agenda';

import { SIN_ORGANIZAR, type Apunte, type BorradorApunte } from '../../models/apunte';
import { claveDe, type Origen, type Renglon } from '../../models/renglon';
import {
  borradorDe,
  conFrase,
  formularioNuevo,
  type Ahora as CuandoSeEscribe,
} from '../formularioApunte';
import type { Tareas } from '../reunirDias';
import type { PorGuardar } from './gestionOrganizar';
import {
  buscarHuecos,
  libreEse,
  MOMENTOS,
  RATO_DE_CADA_MOMENTO,
  type Ahora,
  type Donde,
  type Hueco,
} from './huecos';
import { loOcupado, type Ocupado } from './ocupado';
import { enHora, enMinutos, loQueDura } from './ratos';

const MEDIODIA = 12 * 60;

/** Por la mañana se prepara el día que empieza; después, el siguiente. */
export const queDiaSePrepara = ({ hoy, ahora }: Ahora): string =>
  ahora < MEDIODIA ? hoy : moverDia(hoy, 1);

/** Lo que hace que un día empiece. Un hábito o una oración con hora es cuándo se recuerda. */
const HACE_EMPEZAR: ReadonlySet<Origen> = new Set([
  'cita',
  'tarea',
  'iglesia',
  'predicacion',
  'ensenanza',
]);

export interface LoPrimero {
  readonly renglon: Renglon;
  readonly hora: string;
  /** A qué hora hay que salir para llegar. `null` si no se ha dicho cuánto se tarda. */
  readonly salir: string | null;
}

export interface ComoViene {
  /** Lo suyo. Lo de todos los días no se cuenta: taparía lo que ese tiene de distinto. */
  readonly renglones: readonly Renglon[];
  readonly primero: LoPrimero | null;
  /** Cuándo acaba lo último que tiene hora. */
  readonly hasta: string | null;
  /** De qué hora a qué hora hay algo, en minutos. */
  readonly ocupado: readonly Ocupado[];
  /** Los minutos que quedan sin nada, dentro de las horas con que se cuenta. */
  readonly libre: number;
}

export function comoViene(donde: Donde, dia: string): ComoViene {
  const { hoy, ahora } = donde.cuando;
  const desde = dia === hoy ? enHora(ahora) : '';
  const renglones = (donde.dias.get(dia) ?? []).filter(({ deCadaDia }) => !deCadaDia);
  const primero = renglones.find(
    ({ de, hora, hecho, cancelado }) =>
      HACE_EMPEZAR.has(de) &&
      hora !== null &&
      hora >= desde &&
      hecho !== true &&
      cancelado !== true,
  );
  const ocupado = loOcupado(donde.dias, dia);
  return {
    renglones,
    primero:
      primero === undefined || primero.hora === null
        ? null
        : { renglon: primero, hora: primero.hora, salir: aQueHoraSeSale(primero) },
    hasta: ocupado.length === 0 ? null : enHora(Math.max(...ocupado.map((uno) => uno.hasta))),
    ocupado,
    libre: libreEse(dia, donde).reduce((suma, rato) => suma + loQueDura(rato), 0),
  };
}

function aQueHoraSeSale({ hora, traslado }: Renglon): string | null {
  if (hora === null || traslado === undefined) return null;
  const sale = enMinutos(hora) - traslado;
  // Si hay que salir la víspera, una hora suelta engañaría.
  return sale < 0 ? null : enHora(sale);
}

/** Lo que quedó sin hacer el día antes del que se prepara. Lo de cada día ya vuelve solo. */
export const loQueQuedo = (
  { paraHoy, deAntes }: Pick<Tareas, 'paraHoy' | 'deAntes'>,
  dia: string,
  hoy: string,
): readonly Renglon[] => {
  const vispera = moverDia(dia, -1);
  return (dia > hoy ? paraHoy : deAntes).filter(
    ({ dia: suyo, deCadaDia }) => suyo === vispera && !deCadaDia,
  );
};

// ── Lo que más importa ───────────────────────────────────────────────────

/** Tienen su propio sitio, o no son algo que se elija: un cumpleaños llega solo. */
const NO_SE_ELIGE: ReadonlySet<Origen> = new Set([
  'habito',
  'lectura',
  'oracion',
  'cumple',
  'pago',
]);
/** Lo que se puede traer de otro día. Una cita tiene el suyo. */
const SE_TRAE: ReadonlySet<Origen> = new Set(['tarea', 'sermon']);

const PESO: Readonly<Record<Prioridad, number>> = { urgente: 0, importante: 1, normal: 2, baja: 3 };
const pesoDe = ({ prioridad }: Renglon): number => PESO[prioridad ?? 'normal'];

export interface ParaElegir {
  readonly suyas: readonly Renglon[];
  /** Lo que está por hacer y no tiene ese día. Primero lo que más corre. */
  readonly pendientes: readonly Renglon[];
}

export function paraElegir(
  renglones: readonly Renglon[],
  { deAntes, paraHoy, sinDia }: Pick<Tareas, 'deAntes' | 'paraHoy' | 'sinDia'>,
  dia: string,
  { hoy, ahora }: Ahora,
  /** Lo que se repite no se trae de otro día: ya tiene los suyos. */
  repetidas: ReadonlySet<string>,
): ParaElegir {
  const desde = dia === hoy ? enHora(ahora) : '';
  const suyas = renglones.filter(
    ({ de, deCadaDia, hecho, cancelado, hora, horaFin }) =>
      !NO_SE_ELIGE.has(de) &&
      !deCadaDia &&
      hecho !== true &&
      cancelado !== true &&
      // La cita de hoy que ya pasó no se elige.
      (hecho !== null || hora === null || (horaFin ?? hora) >= desde),
  );
  const pendientes = [...(dia > hoy ? paraHoy : []), ...[...deAntes].reverse(), ...sinDia].filter(
    ({ de, id, espera }) => SE_TRAE.has(de) && !repetidas.has(id) && espera === undefined,
  );
  return {
    suyas,
    // Con la misma prisa se quedan como estaban: `sort` no las mueve.
    pendientes: pendientes.sort((uno, otro) => pesoDe(uno) - pesoDe(otro)),
  };
}

/** Algo elegido: lo que ya había, o lo que se acaba de escribir. */
export type Elegida =
  | { readonly clave: string; readonly renglon: Renglon }
  | { readonly clave: string; readonly nueva: BorradorApunte };

export const tituloDe = (una: Elegida): string =>
  'renglon' in una ? una.renglon.titulo : una.nueva.titulo;

/** «Llamar a Pedro a las 10»: se entiende como en la agenda, y es de ese día se diga lo que se diga. */
export function nuevaDe(
  frase: string,
  dia: string,
  cuando: CuandoSeEscribe & { readonly idioma: string },
): BorradorApunte {
  const escrito = conFrase(formularioNuevo({ clase: 'tarea', fecha: dia }), frase, cuando);
  return { ...borradorDe(escrito), fecha: dia, fechaFin: null, repeticion: null };
}

/** Lo que se le echa a algo mientras no se diga otra cosa, y lo menos que merece la pena apartar. */
const UN_RATO = 60;
const RATO_CORTO = 30;

/** Un rato por la mañana, otro por la tarde y otro por la noche: los que haya ese día. */
export function ratosPara(
  donde: Donde,
  dia: string,
  lleva: number | null | undefined,
): readonly Hueco[] {
  const minutos = lleva ?? UN_RATO;
  const ratos = MOMENTOS.flatMap((momento) =>
    buscarHuecos(donde, { dia, minutos, momento, cuantos: 1 }).filter(
      (hueco) =>
        hueco.dia === dia &&
        enMinutos(hueco.hora) >= RATO_DE_CADA_MOMENTO[momento].desde &&
        enMinutos(hueco.hora) < RATO_DE_CADA_MOMENTO[momento].hasta,
    ),
  );
  if (ratos.length > 0 || minutos <= RATO_CORTO || lleva) return ratos;
  return ratosPara(donde, dia, RATO_CORTO);
}

/** ¿Se le puede apartar un rato? A lo que ya tiene hora, no hace falta. */
export const pideRato = (una: Elegida): boolean =>
  'renglon' in una
    ? una.renglon.hora === null && una.renglon.hecho !== null
    : una.nueva.clase === 'tarea' && una.nueva.hora === null;

const loQueLleva = ({ hora, horaFin }: Hueco): number => enMinutos(horaFin) - enMinutos(hora);

/** Con su hora, y lo que va a llevar: así ese rato deja de estar libre. */
const conSuRato = (borrador: BorradorApunte, rato: Hueco): BorradorApunte => ({
  ...borrador,
  hora: rato.hora,
  lleva: loQueLleva(rato),
  aviso: borrador.aviso ?? 0,
});

export interface DiaPorGuardar {
  readonly porGuardar: readonly PorGuardar[];
  /** Lo que alguien se propuso en un sermón y se trae a ese día. */
  readonly acciones: readonly string[];
  /** Las claves de lo elegido, con los identificadores de lo nuevo por su orden. */
  readonly importantes: (nuevos: readonly string[]) => readonly string[];
}

/** Todo lo que hay que guardar para que lo elegido sea de ese día. */
export function diaPorGuardar(
  elegidas: readonly Elegida[],
  dia: string,
  apuntes: readonly Apunte[],
  /** El que se le aparta a la primera, si se quiere. */
  rato: Hueco | null,
  /** De una que es un paso de una predicación, cuál. */
  predicacionDe: (renglon: Renglon) => string | null,
): DiaPorGuardar {
  const porGuardar: PorGuardar[] = [];
  const acciones: string[] = [];
  const nuevas: string[] = [];

  elegidas.forEach((una, i) => {
    const suRato = i === 0 && pideRato(una) ? rato : null;
    if ('nueva' in una) {
      nuevas.push(una.clave);
      porGuardar.push({
        clave: una.clave,
        borrador: suRato === null ? una.nueva : conSuRato(una.nueva, suRato),
      });
      return;
    }
    const { renglon } = una;
    const apunte = apuntes.find(({ id }) => renglon.de === 'tarea' && id === renglon.id);
    const deOtroDia = renglon.dia !== dia;
    if (renglon.de === 'sermon' && deOtroDia) acciones.push(renglon.id);
    if (apunte !== undefined && apunte.repeticion === null) {
      if (!deOtroDia && suRato === null) return;
      const suya: BorradorApunte = { ...apunte, fecha: dia };
      porGuardar.push({
        clave: una.clave,
        borrador: suRato === null ? suya : conSuRato(suya, suRato),
      });
      return;
    }
    // Lo que no es una tarea suelta no puede llevar la hora: se aparta un rato para ello.
    if (suRato === null) return;
    const predicacion = predicacionDe(renglon);
    porGuardar.push({
      clave: `rato:${una.clave}`,
      borrador: {
        ...SIN_ORGANIZAR,
        clase: 'cita',
        titulo: renglon.titulo,
        fecha: dia,
        fechaFin: null,
        hora: suRato.hora,
        horaFin: suRato.horaFin,
        lugar: '',
        personas: [],
        notas: '',
        aviso: 0,
        repeticion: null,
        acuerdoDe: '',
        encargadaA: '',
        bloque: predicacion === null ? 'pendientes' : 'preparacion',
        preparaA: predicacion ?? '',
      },
    });
  });

  const enOrden = porGuardar.filter(({ borrador }) => borrador.id === undefined);
  return {
    porGuardar,
    acciones,
    importantes: (nuevos) =>
      elegidas.map((una) => {
        if ('renglon' in una) return claveDe({ ...una.renglon, dia });
        const id = nuevos[enOrden.findIndex(({ clave }) => clave === una.clave)] ?? '';
        return `${una.nueva.clase}:${id}:${dia}`;
      }),
  };
}
