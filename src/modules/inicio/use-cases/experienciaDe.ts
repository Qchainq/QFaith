// Para qué le ayuda Inicio a cada quien, y lo que se le propone por ello.
//
// Es la misma aplicación para todos: la experiencia no esconde nada, solo decide qué va primero
// mientras la persona no elija otra cosa.
import {
  ACCESOS_A_LA_VISTA,
  PASOS_DEL_CAMINO,
  RAPIDOS_A_LA_VISTA,
  type Experiencia,
  type PasoElegible,
} from '@modules/agenda/models/organizacion';

import { creablesAMano, DE_LAS_CUENTAS, type Creable } from '../models/creables';
import { puedeSerAcceso, type Modulo } from '../models/modulos';

/** Con estas ya no es que acompañe a alguien: lleva un grupo. */
export const PERSONAS_DE_QUIEN_LIDERA = 3;

export interface LoQueUsa {
  /** A cuántas acompaña. */
  readonly personas: number;
  /** Cuántas ha preparado, o está preparando. */
  readonly predicaciones: number;
  /** Alguien le acompaña a él. */
  readonly leAcompanan: boolean;
  /** Lleva aquí sus cuentas. */
  readonly finanzas: boolean;
}

/** La que eligió o, mientras no elija, la que se parece a lo que hace. */
export function experienciaDe(elegida: Experiencia | null, usa: LoQueUsa): Experiencia {
  if (elegida !== null) return elegida;
  if (usa.predicaciones > 0 || usa.personas >= PERSONAS_DE_QUIEN_LIDERA) return 'liderazgo';
  return usa.personas > 0 || usa.leAcompanan ? 'discipulado' : 'espiritual';
}

/** Los que se proponen, y detrás los que ocupan el sitio del que no esté. */
const ACCESOS_DE: Readonly<Record<Experiencia, readonly Modulo[]>> = {
  espiritual: ['diario', 'planes', 'habitos', 'memorial', 'iglesia'],
  discipulado: ['personas', 'planes', 'diario', 'iglesia', 'habitos'],
  liderazgo: ['personas', 'predicaciones', 'iglesia', 'diario', 'planes'],
};

/** Los que van delante de sus finanzas: lo suyo con Dios y con los demás sigue siendo lo primero. */
const ANTES_QUE_LAS_CUENTAS = ACCESOS_A_LA_VISTA - 1;

/**
 * En «Mi crecimiento», quien es acompañado y no acompaña a nadie entra por su proceso. Y quien
 * lleva sus cuentas aquí las tiene a mano, sin tener que ir a elegirlo: se apunta a diario.
 */
function propuestosEn(
  experiencia: Experiencia,
  { personas, leAcompanan, finanzas }: LoQueUsa,
): readonly Modulo[] {
  const suyos = ACCESOS_DE[experiencia].map((modulo): Modulo =>
    experiencia === 'discipulado' && modulo === 'personas' && personas === 0 && leAcompanan
      ? 'miProceso'
      : modulo,
  );
  if (!finanzas) return suyos;
  return [
    ...suyos.slice(0, ANTES_QUE_LAS_CUENTAS),
    'finanzas',
    ...suyos.slice(ANTES_QUE_LAS_CUENTAS),
  ];
}

export interface ParaLosAccesos {
  readonly experiencia: Experiencia;
  /** Los que eligió, como estén guardados. `null`: los de su experiencia. */
  readonly elegidos: readonly string[] | null;
  readonly hay: readonly Modulo[];
  readonly usa: LoQueUsa;
}

/**
 * Los que van en Inicio. De lo que eligió, lo que hoy no se pueda abrir —o lo que ponga una
 * versión más nueva en otro teléfono— deja su sitio a uno de los propuestos: no queda un hueco.
 * Quien eligió dos tiene dos.
 */
export function accesosDe({ experiencia, elegidos, hay, usa }: ParaLosAccesos): readonly Modulo[] {
  const seAbren = hay.filter(puedeSerAcceso);
  const suyos = (elegidos ?? []).flatMap((elegido) => seAbren.filter((uno) => uno === elegido));
  const propuestos = propuestosEn(experiencia, usa).filter((uno) => seAbren.includes(uno));
  const cuantos = elegidos === null || elegidos.length === 0 ? ACCESOS_A_LA_VISTA : elegidos.length;
  return [...new Set([...suyos, ...propuestos])].slice(0, cuantos);
}

/**
 * Lo que se apunta de un toque desde Inicio. Sin elegir, lo del dinero en cuanto lleva aquí sus
 * cuentas, que es lo que se apunta varias veces al día; los demás tienen el «+». Lo elegido que hoy no
 * toque no se cambia por otra cosa: aquí un hueco no se nota.
 */
export function rapidosDe(
  elegidos: readonly string[] | null,
  { finanzas }: Pick<LoQueUsa, 'finanzas'>,
): readonly Creable[] {
  if (elegidos === null) return finanzas ? DE_LAS_CUENTAS : [];
  const hay = creablesAMano(finanzas);
  return [...new Set(elegidos.flatMap((elegido) => hay.filter((uno) => uno === elegido)))];
}

/**
 * Lo que quiere en «Tu camino de hoy»: lo que eligió o, si no, de todo. Cuál va antes cuando no
 * cabe lo decide su experiencia, al preparar el camino.
 */
export const pasosDe = (elegidos: readonly PasoElegible[] | null): readonly PasoElegible[] =>
  elegidos ?? PASOS_DEL_CAMINO;

/** Lo pone si no está, o lo quita, en el orden en que se recorren. El último no se quita. */
export function alternarPaso(
  puestos: readonly PasoElegible[],
  paso: PasoElegible,
): readonly PasoElegible[] {
  const quedan = PASOS_DEL_CAMINO.filter((uno) => puestos.includes(uno) !== (uno === paso));
  return quedan.length === 0 ? puestos : quedan;
}

/** Lo pone al final si cabe, o lo quita. Si no cabe otro, o es el último, no cambia nada. */
export function alternarAcceso(puestos: readonly Modulo[], modulo: Modulo): readonly Modulo[] {
  if (!puestos.includes(modulo)) {
    return puestos.length < ACCESOS_A_LA_VISTA ? [...puestos, modulo] : puestos;
  }
  return puestos.length === 1 ? puestos : puestos.filter((uno) => uno !== modulo);
}

/** Lo pone al final si cabe, o lo quita. Se puede quedar sin ninguno. */
export function alternarRapido(puestos: readonly Creable[], que: Creable): readonly Creable[] {
  if (puestos.includes(que)) return puestos.filter((uno) => uno !== que);
  return puestos.length < RAPIDOS_A_LA_VISTA ? [...puestos, que] : puestos;
}
