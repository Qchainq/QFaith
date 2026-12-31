// De lo que se rellena en «Crear mi plan» al plan que se guarda.
//
// Con lo primero que se elige ya hay un plan entero: el tiempo, los días, el orden y el nombre
// salen puestos. Quien no quiera pensar pulsa «Empezar», y quien quiera lo cambia.
import type { TFunction } from 'i18next';
import { z } from 'zod';

import {
  diaDeLaSemanaDe,
  esDia,
  mesDe,
  moverDia,
  moverMes,
  primerDiaDe,
} from '@shared/i18n/calendario';

import type { Plazo } from '../models/calendarioDelPlan';
import {
  nombreQueCabe,
  ORDENES,
  QUE_LEER,
  TODOS_LOS_DIAS,
  type AjustesDePlan,
  type DelGrupo,
  type Eleccion,
  type PlanPropio,
} from '../models/planPropio';
import {
  eleccionDeLecturas,
  LIBROS_DE,
  ordenDeLecturas,
  ordenesPara,
  ponerEnOrden,
} from '../models/reparto';
import {
  nombreParaElPlan,
  plazoConCalma,
  plazoDeEntrada,
  proponer,
  type Propuesta,
} from './proponerPlan';

const entero = (hasta: number) => z.number().int().min(1).max(hasta);

/** Diez años: más es un número mal escrito. */
export const LO_MAS_LARGO = 3660;

const esquemaPlazo: z.ZodType<Plazo> = z.union([
  z.object({
    clase: z.enum(['dias', 'semanas', 'meses', 'anos']),
    cuantos: entero(LO_MAS_LARGO),
  }),
  z.object({ clase: z.literal('hasta'), dia: z.string().refine(esDia) }),
  z.object({ clase: z.literal('alDia'), capitulos: entero(100) }),
]);

/**
 * Lo que hay en el formulario. También es lo que se guarda si se deja a medias, así que
 * admite no haber elegido nada todavía.
 */
export const esquemaFormularioPlan = z.object({
  tipo: z.enum(QUE_LEER).nullable(),
  /** Solo se miran con «Elegir libros». Se guardan aunque se cambie de tarjeta. */
  libros: z.array(z.string()),
  /** `null` es el que se propone para lo elegido. */
  plazo: esquemaPlazo.nullable(),
  empieza: z.string().refine(esDia),
  dias: z.array(z.number().int().min(1).max(7)),
  orden: z.enum(ORDENES),
  aviso: z.string().nullable(),
  /** Vacío es el que se propone, que cambia con lo elegido. */
  nombre: z.string(),
});

export type FormularioPlan = z.infer<typeof esquemaFormularioPlan>;

export const formularioPlanEnBlanco = (
  hoy: string,
  /** Con más gente, el lunes que viene: empezando hoy, quien se une mañana entra por la segunda. */
  empieza = hoy,
): FormularioPlan => ({
  tipo: null,
  libros: [],
  plazo: null,
  empieza,
  dias: [...TODOS_LOS_DIAS],
  orden: 'seguido',
  aviso: null,
  nombre: '',
});

/** Lo que se ha elegido leer, o `null` si aún nada. */
export function eleccionDe({
  tipo,
  libros,
}: Pick<FormularioPlan, 'tipo' | 'libros'>): Eleccion | null {
  if (tipo === null) return null;
  const suyos = tipo === 'libros' ? ponerEnOrden(libros) : LIBROS_DE[tipo];
  return suyos.length === 0 ? null : { tipo, libros: suyos };
}

/** Todo lo que se enseña de un plan que todavía no existe. */
export interface PlanEnProyecto {
  readonly eleccion: Eleccion;
  /** El elegido, o el que se propone. */
  readonly plazo: Plazo;
  /** El que se pone solo. Es lo que se ve en gris en el campo. */
  readonly nombrePropuesto: string;
  readonly propuesta: Propuesta;
  /** Si pide demasiado cada día, en cuánto se leería con calma. `null` si no hace falta. */
  readonly conCalma: Plazo | null;
  /** Lo que se guarda al pulsar «Empezar». */
  readonly plan: PlanPropio;
}

/**
 * El plan que saldría de lo que hay en el formulario, o `null` si todavía no da para uno: no
 * se ha elegido qué leer, ni un día en que leerlo, o se quiere acabar antes de empezar.
 */
export function planEnProyecto(
  t: TFunction,
  idioma: string,
  formulario: FormularioPlan,
  hoy: string,
): PlanEnProyecto | null {
  const eleccion = eleccionDe(formulario);
  if (eleccion === null) return null;
  const plazo = formulario.plazo ?? plazoDeEntrada(eleccion);
  if (plazo === null) return null;

  // Uno que se dejó a medias la semana pasada empieza hoy, no la semana pasada.
  const empieza = formulario.empieza < hoy ? hoy : formulario.empieza;
  // Los dos testamentos a la vez no valen para quien después eligió solo el Nuevo.
  const orden = ordenesPara(eleccion.libros).includes(formulario.orden)
    ? formulario.orden
    : 'seguido';
  const dias = [...new Set(formulario.dias)].sort((a, b) => a - b);
  const propuesta = proponer({ libros: eleccion.libros, orden, plazo, dias, empieza });
  if (propuesta === null) return null;

  // «En 1 año», de algo que se acaba en nueve meses, no sería verdad ni el primer día.
  const nombrePropuesto = nombreParaElPlan(
    t,
    idioma,
    eleccion,
    propuesta.sobraTiempo ? null : plazo,
  );
  return {
    eleccion,
    plazo,
    nombrePropuesto,
    propuesta,
    conCalma: propuesta.esMucho ? plazoConCalma(eleccion, { orden, dias, empieza }) : null,
    plan: {
      nombre: nombreQueCabe(formulario.nombre) || nombrePropuesto,
      que: eleccion,
      lecturas: propuesta.lecturas,
      orden,
      dias,
      empieza,
      aviso: formulario.aviso,
      grupo: null,
      dejeDe: null,
      vueltaDe: null,
    },
  };
}

// ── Cuándo se empieza ────────────────────────────────────────────────────

export type Comienzo = 'hoy' | 'manana' | 'lunes' | 'dia1';

/** Nunca hoy, ni siquiera un lunes: es para lo que necesita unos días. */
export const elLunesQueViene = (hoy: string): string => moverDia(hoy, 8 - diaDeLaSemanaDe(hoy));

/** «Hoy», «mañana», «el lunes», «el día 1», cada uno con su fecha y sin repetir ninguna. */
export function comienzosDesde(
  hoy: string,
): readonly { readonly cual: Comienzo; readonly dia: string }[] {
  const lunes = elLunesQueViene(hoy);
  const todos = [
    { cual: 'hoy', dia: hoy },
    { cual: 'manana', dia: moverDia(hoy, 1) },
    { cual: 'lunes', dia: lunes },
    { cual: 'dia1', dia: primerDiaDe(moverMes(mesDe(hoy), 1)) },
  ] as const;
  // Un domingo, «mañana» y «el lunes» son el mismo día: se queda el primero.
  return todos.filter(({ dia }, i) => todos.findIndex((otro) => otro.dia === dia) === i);
}

// ── Con unas lecturas que vienen de otro sitio ───────────────────────────

/**
 * Un plan con unas lecturas ya hechas: las de un grupo, que son las mismas para todo el mundo.
 *
 * De ellas se saca qué se lee y en qué orden, porque no lo dicen.
 */
export function planConEstasLecturas(parametros: {
  readonly nombre: string;
  readonly lecturas: readonly string[];
  readonly empieza: string;
  readonly ajustes?: AjustesDePlan;
  readonly grupo: DelGrupo | null;
}): PlanPropio {
  const { nombre, lecturas, empieza, ajustes, grupo } = parametros;
  return {
    nombre: nombreQueCabe(nombre),
    que: eleccionDeLecturas(lecturas),
    lecturas,
    orden: ordenDeLecturas(lecturas),
    dias: ajustes?.dias ?? grupo?.dias ?? TODOS_LOS_DIAS,
    empieza,
    aviso: ajustes?.aviso ?? null,
    grupo,
    dejeDe: null,
    vueltaDe: null,
  };
}
