// Lo que ya se sabe al preparar la semana: así se toca, en vez de escribir.
//
// Cada pregunta trae lo suyo —lo que ya está puesto, lo que quedó por hacer, lo que se enseña
// dentro de poco— y de lo que falta no se dice nada: es un sitio donde pensar la semana, no
// donde rendir cuentas de la anterior (invariante 12).
import { diaDeLaSemanaDe, escrituraDelCalendario, moverDia } from '@shared/i18n/calendario';
import { diaDe } from '@shared/i18n/fechas';
import type { ClaseDeBloque, Prioridad } from '@shared/services/contenido/agenda';
import { igualar, palabrasDe } from '@shared/services/contenido/palabras';

import { DIAS_DE_LA_SEMANA } from '../../models/organizacion';
import type { Origen, Renglon } from '../../models/renglon';
import { entenderFrase, type CuandoSeEscribe, type Entendido } from '../entenderFrase';
import { reunirDias, reunirTareas, type LoQueHay } from '../reunirDias';
import { diasDe, type Ahora } from './huecos';
import type { Dias } from './ocupado';
import { apartadosPara, minutosApartados } from './prepararPredicacion';
import { LO_QUE_LLEVA_SIN_DECIR } from './formularioSemana';
import { enMinutos } from './ratos';

/** A lo que hay que ir. Una tarea se hace cuando se puede, y un rato apartado es de otra pregunta. */
const COMPROMISOS: ReadonlySet<Origen> = new Set(['cita', 'iglesia', 'predicacion', 'ensenanza']);

export interface DeUnDia {
  readonly dia: string;
  readonly renglones: readonly Renglon[];
}

/** Lo que ya hay en la agenda, por días. Los días sin nada no están. */
export const compromisosDe = (dias: Dias, cuales: readonly string[]): readonly DeUnDia[] =>
  cuales.flatMap((dia) => {
    const renglones = (dias.get(dia) ?? []).filter(
      ({ de, bloque, cancelado }) =>
        COMPROMISOS.has(de) && bloque === undefined && cancelado !== true,
    );
    return renglones.length === 0 ? [] : [{ dia, renglones }];
  });

export interface RatoPuesto {
  readonly id: string;
  readonly titulo: string;
  readonly hora: string | null;
  readonly horaFin: string | null;
  /** Los días en que cae esa semana. */
  readonly dias: readonly string[];
}

/** Los ratos que ya están apartados para algo. Los de una misma serie, juntos. */
export function ratosPuestos(
  dias: Dias,
  cuales: readonly string[],
  para: ClaseDeBloque,
): readonly RatoPuesto[] {
  const juntos = new Map<string, RatoPuesto>();
  for (const dia of cuales) {
    for (const { id, titulo, hora, horaFin, bloque } of dias.get(dia) ?? []) {
      if (bloque !== para) continue;
      const antes = juntos.get(id);
      juntos.set(id, { id, titulo, hora, horaFin, dias: [...(antes?.dias ?? []), dia] });
    }
  }
  return [...juntos.values()];
}

/** Hasta cuándo se mira más allá de la semana: lo del domingo que viene se prepara en esta. */
const DIAS_DESPUES = 14;

export interface EnsenanzaCerca {
  readonly id: string;
  readonly titulo: string;
  readonly fecha: string;
  /** Los minutos que ya tiene apartados. */
  readonly apartados: number;
  /** Los que faltan para lo que se suele tardar. Cero si ya los tiene. */
  readonly quedan: number;
}

/** Lo que se va a predicar o a enseñar pronto y todavía se puede preparar esa semana. */
export function ensenanzasCerca(
  { predicaciones = [], apuntes }: LoQueHay,
  laSemana: readonly string[],
  loQueSeTarda: number,
): readonly EnsenanzaCerca[] {
  const [primero, ultimo] = [laSemana[0], laSemana.at(-1)];
  if (primero === undefined || ultimo === undefined) return [];
  const hasta = moverDia(ultimo, DIAS_DESPUES);
  return predicaciones
    .flatMap(({ id, titulo, fecha }) => {
      // La de ese mismo día ya no tiene antes.
      if (fecha === null || fecha <= primero || fecha > hasta) return [];
      const apartados = minutosApartados(apartadosPara(apuntes, id));
      return [{ id, titulo, fecha, apartados, quedan: Math.max(0, loQueSeTarda - apartados) }];
    })
    .sort((uno, otro) => uno.fecha.localeCompare(otro.fecha));
}

export interface TareaPorHacer {
  readonly id: string;
  readonly titulo: string;
  /** El que tenía. Vacío si ninguno. */
  readonly dia: string;
  readonly minutos: number;
  readonly prioridad: Prioridad;
}

export interface PorHacer {
  readonly deOtroDia: readonly TareaPorHacer[];
  readonly sinDia: readonly TareaPorHacer[];
  readonly deLaSemana: readonly TareaPorHacer[];
}

/**
 * Lo que está por hacer y se puede poner en la semana.
 *
 * Lo que se repite ya tiene sus días, y lo que se encargó a otra persona no es de esta. Una acción
 * de un sermón o un paso de una predicación se cambian donde están.
 */
export function porHacer(hay: LoQueHay, laSemana: readonly string[], hoy: string): PorHacer {
  const { deAntes, paraHoy, masAdelante, sinDia } = reunirTareas(hay, hoy);
  const sueltas = new Set(
    hay.apuntes.flatMap(({ id, repeticion }) => (repeticion === null ? [id] : [])),
  );
  const suyas = (todas: readonly Renglon[]): readonly TareaPorHacer[] =>
    todas
      .filter(({ de, id }) => de === 'tarea' && sueltas.has(id))
      .map(({ id, titulo, dia, lleva, prioridad }) => ({
        id,
        titulo,
        dia,
        minutos: lleva ?? LO_QUE_LLEVA_SIN_DECIR,
        prioridad: prioridad ?? 'normal',
      }));
  return {
    deOtroDia: suyas(deAntes),
    sinDia: suyas(sinDia),
    deLaSemana: suyas([...paraHoy, ...masAdelante]).filter(({ dia }) => laSemana.includes(dia)),
  };
}

/**
 * Lo que dice una frase escrita al preparar una semana.
 *
 * Quien prepara la que viene y escribe «el jueves» piensa en el de esa semana, aunque antes haya
 * otro. «Mañana» y «el 20» son los que son. Se distinguen leyéndola como si fuera otro día: lo que
 * cae en el mismo sitio se lea cuando se lea es un día de la semana, y no una distancia.
 */
export function entenderParaLaSemana(
  frase: string,
  lunes: string,
  cuando: Omit<CuandoSeEscribe, 'dia'>,
): Entendido {
  const desde = (hoy: string): Entendido => entenderFrase(frase, { ...cuando, hoy, dia: hoy });
  const domingo = moverDia(lunes, DIAS_DE_LA_SEMANA - 1);
  const cae = ({ fecha }: Entendido): boolean =>
    fecha !== null && fecha >= lunes && fecha <= domingo && fecha >= cuando.hoy;
  const deVerdad = desde(cuando.hoy);
  if (deVerdad.fecha === null || cae(deVerdad)) return deVerdad;
  const [antes, vispera, elLunes] = [-2, -1, 0].map((dias) => desde(moverDia(lunes, dias)));
  const seRepite = vispera?.fecha === antes?.fecha || vispera?.fecha === elLunes?.fecha;
  return vispera !== undefined && cae(vispera) && seRepite ? vispera : deVerdad;
}

/**
 * «La clase de jóvenes del sábado» es su nombre entero, y aun así dice de qué día es. Solo para lo
 * que se enseña: en «Pedir el material del sábado» el sábado no es el día de pedirlo.
 */
export function entenderEnsenanza(
  frase: string,
  lunes: string,
  cuando: Omit<CuandoSeEscribe, 'dia'>,
): Entendido {
  const dicho = entenderParaLaSemana(frase, lunes, cuando);
  if (dicho.fecha !== null) return dicho;
  const { diaDeLaSemana } = escrituraDelCalendario(cuando.idioma);
  const palabras = palabrasDe(frase);
  const dia = diasDe(lunes, moverDia(lunes, DIAS_DE_LA_SEMANA - 1)).find(
    (uno) => uno >= cuando.hoy && palabras.includes(igualar(diaDeLaSemana(diaDeLaSemanaDe(uno)))),
  );
  return dia === undefined ? dicho : { ...dicho, fecha: dia };
}

export interface LoQueHubo {
  /** Con quién se estuvo, sin repetir. */
  readonly personas: readonly string[];
  readonly hechas: number;
  readonly citas: number;
}

/**
 * Lo que hubo la semana de antes. Solo lo que hubo: ni cuánto faltó, ni si fue más o menos que
 * otra. `null` si no hay nada que contar.
 */
export function loQueHuboAntes(
  { apuntes }: LoQueHay,
  lunes: string,
  { hoy, ahora }: Ahora,
): LoQueHubo | null {
  const desde = moverDia(lunes, -DIAS_DE_LA_SEMANA);
  const hasta = moverDia(lunes, -1);
  const deEsos = (dia: string): boolean => dia >= desde && dia <= hasta && dia <= hoy;
  const citas = new Set<string>();
  const hechas: string[] = [];
  for (const [dia, suyos] of reunirDias({ apuntes }, { desde, hasta, hoy })) {
    for (const { de, id, hora, horaFin, bloque } of suyos) {
      if (de !== 'cita' || bloque !== undefined) continue;
      const acaba = horaFin ?? hora;
      const paso = dia < hoy || (dia === hoy && acaba !== null && enMinutos(acaba) < ahora);
      if (paso) citas.add(id);
    }
  }
  for (const { id, clase, completadaEn, hechas: susDias, encargadaA } of apuntes) {
    if (clase !== 'tarea' || encargadaA !== '') continue;
    if (completadaEn !== null && deEsos(diaDe(completadaEn))) hechas.push(id);
    hechas.push(...susDias.filter(deEsos).map(() => id));
  }
  const conQuien = new Map<string, string>();
  for (const { id, personas } of apuntes) {
    if (!citas.has(id) && !hechas.includes(id)) continue;
    for (const nombre of personas) {
      if (!conQuien.has(igualar(nombre))) conQuien.set(igualar(nombre), nombre);
    }
  }
  if (citas.size === 0 && hechas.length === 0) return null;
  return { personas: [...conQuien.values()], hechas: hechas.length, citas: citas.size };
}
