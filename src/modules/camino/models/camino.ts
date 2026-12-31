// «Tu camino de hoy»: unos pocos pasos, los que la persona ha elegido, con lo que de verdad hay
// hoy para cada uno.
//
// **Nada inventado y nada obligado.** Un paso está porque hay algo que leer, por lo que orar o a
// quien ver; se puede saltar, y saltarlo no deja rastro de haber faltado a nada (invariante 12).
import type { Renglon } from '@modules/agenda/models/renglon';
import type { Meta } from '@modules/metas/models/meta';
import type { EstadoPulso } from '@modules/pulso/models/pulso';
import type { Referencia } from '@shared/services/contenido/referencia';

import type { MomentoDeOracion, TemaDeOracion } from '@modules/oracion/models/guiada';

/** Más de tres ya es una lista de tareas. */
export const MAXIMO_DE_PASOS = 3;

/** Lo que hace falta para decir su nombre. */
export type MetaDelPaso = Pick<Meta, 'clase' | 'titulo'>;

interface Comun {
  /** Con qué se apunta que se ha pasado por él. Si cambia lo que hay que hacer, es otro. */
  readonly clave: string;
  readonly hecho: boolean;
  /** Se dejó para otro momento. */
  readonly saltado: boolean;
  /** Una de las metas que se ha puesto, si darlo cuenta para ella. */
  readonly meta?: MetaDelPaso;
}

/** Los que son estar un rato con Dios dicen cuánto llevan. Cero, si no se sabe. */
interface ConMinutos extends Comun {
  readonly minutos: number;
}

export interface LeeDelPlan extends ConMinutos {
  readonly que: 'lee';
  readonly origen: 'plan';
  /** `claveDeDia`. */
  readonly lecturaId: string;
  /** «Génesis 1–3». */
  readonly titulo: string;
  /** De qué plan. */
  readonly plan: string;
  /** Por qué capítulo se sigue. `null`: se abre en su plan, que lleva un texto que leer antes. */
  readonly pasaje: Referencia | null;
  readonly aMedias: boolean;
  /** Es un día de un plan guiado: también se piensa, se ora y se hace algo. */
  readonly guiada: boolean;
  /** Lo que hay que marcar para darla por leída. */
  readonly renglon: Renglon;
}

export interface LeeUnPasaje extends ConMinutos {
  readonly que: 'lee';
  readonly origen: 'pasaje';
  readonly pasaje: Referencia;
}

export interface Ora extends ConMinutos {
  readonly que: 'ora';
  readonly tema: TemaDeOracion;
  /** Las partes en que se ora, por su orden. */
  readonly momentos: readonly MomentoDeOracion[];
  /** Lo que respondió al corazón, si es de lo que se ora. */
  readonly estado: EstadoPulso | null;
}

export interface Reflexiona extends ConMinutos {
  readonly que: 'reflexiona';
  readonly pasaje: Referencia;
  /** Es del que se acaba de leer: «este pasaje» basta para saber cuál. */
  readonly esElQueSeLee: boolean;
  /** Con poco tiempo, una sola pregunta. */
  readonly soloUna: boolean;
}

export interface AQuien {
  readonly id: string;
  readonly nombre: string;
}

export interface Acompana extends Comun {
  readonly que: 'acompana';
  readonly persona: AQuien;
  /**
   * Las personas salen en Inicio. Si las ha quitado de ahí, la tarjeta no dice quién es: se tiene
   * abierta con alguien al lado.
   */
  readonly seNombra: boolean;
  readonly hora: string | null;
  readonly renglon: Renglon;
}

export interface Atiende extends Comun {
  readonly que: 'atiende';
  readonly renglon: Renglon;
}

/**
 * Algo que eligió cuidar y para lo que hoy no hay nada en la agenda: una de sus metas, o alguien a
 * quien le toca según cada cuánto quiso verse.
 */
export interface Cuida extends Comun {
  readonly que: 'cuida';
  /** De qué meta es, si es de alguna. */
  readonly metaId: string | null;
  /** A quién acercarse, si le toca a alguien. */
  readonly persona: AQuien | null;
  /** Para qué la quiere, con sus palabras. No sale en la tarjeta. */
  readonly porque: string;
}

export type Lee = LeeDelPlan | LeeUnPasaje;
export type Paso = Lee | Ora | Reflexiona | Acompana | Atiende | Cuida;

export interface CaminoDeHoy {
  readonly pasos: readonly Paso[];
  /** El primero está al caer, y por eso va antes que estar con Dios. */
  readonly corre: boolean;
  /** Lo que lleva entero, contando solo lo que es estar con Dios. Cero, si no se sabe. */
  readonly minutos: number;
  /** Lo que lleva lo que falta. */
  readonly quedan: number;
  readonly empezado: boolean;
  /** Se llegó al final, haciéndolos todos o dejando alguno. No se vuelve a pedir hoy. */
  readonly acabado: boolean;
}

/** Quien responde al corazón después de haber leído tiene otra lectura y otra oración. */
export const claveDeComoEsta = (que: 'lee' | 'ora', estado: EstadoPulso | null): string =>
  estado === null ? que : `${que}:${estado}`;

export const minutosDelPaso = (paso: Paso): number => ('minutos' in paso ? paso.minutos : 0);

export const estaPendiente = ({ hecho, saltado }: Pick<Paso, 'hecho' | 'saltado'>): boolean =>
  !hecho && !saltado;

/**
 * Por cuál se sigue: el primero que falta. Con todos vistos, uno de los que se dejaron, y si no
 * queda ninguno, desde el principio: se ha venido a repasarlo.
 */
export function porCualSeSigue(pasos: readonly Paso[]): number {
  const falta = pasos.findIndex(estaPendiente);
  return falta >= 0
    ? falta
    : Math.max(
        0,
        pasos.findIndex(({ hecho }) => !hecho),
      );
}
