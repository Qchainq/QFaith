// Lo que comparten las pruebas de los planes. No es una suite.
import type { DiaCompletado, Inscripcion } from '../models/plan';
import { TODOS_LOS_DIAS, type PlanPropio } from '../models/planPropio';

/** Unas lecturas cortas, de libros cortos: Rut y Judas, un capítulo cada vez. */
export const RUT_Y_JUDAS = ['RUT 1', 'RUT 2', 'RUT 3', 'RUT 4', 'JUD 1'] as const;

export const planPropioDePrueba = (extra: Partial<PlanPropio> = {}): PlanPropio => ({
  nombre: 'Rut y Judas, sin prisa',
  que: { tipo: 'libros', libros: ['RUT', 'JUD'] },
  lecturas: [...RUT_Y_JUDAS],
  orden: 'seguido',
  dias: TODOS_LOS_DIAS,
  empieza: '2026-08-01',
  aviso: null,
  grupo: null,
  dejeDe: null,
  vueltaDe: null,
  ...extra,
});

/** Del catálogo, salvo que se le pase un `propio`. */
export function inscripcionDePrueba(extra: Partial<Inscripcion> = {}): Inscripcion {
  const { propio = null } = extra;
  const planId = extra.planId ?? 'plan-1';
  return {
    id: 'inscripcion-1',
    planId,
    recorrido: planId,
    esPropio: propio !== null,
    propio,
    ilegible: false,
    diaActual: 1,
    estado: 'active',
    empezadoEn: '2026-08-01',
    completadoEn: null,
    aviso: propio?.aviso ?? null,
    dias: propio?.dias ?? TODOS_LOS_DIAS,
    ...extra,
  };
}

export const diaDePrueba = (
  numero: number,
  completadoEn: string | null,
  extra: Partial<DiaCompletado> = {},
): DiaCompletado => ({
  inscripcionId: 'inscripcion-1',
  numero,
  completadoEn,
  reflexion: '',
  hechos: [],
  animo: null,
  ilegible: false,
  ...extra,
});

/**
 * Números al azar que son siempre los mismos: si algo falla, falla igual la próxima vez.
 * Es el generador `mulberry32`, y solo vale para esto.
 */
export function azarCon(semilla: number) {
  let estado = semilla;
  const entre0y1 = (): number => {
    estado = (estado + 0x6d2b79f5) | 0;
    let t = Math.imul(estado ^ (estado >>> 15), 1 | estado);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const entero = (desde: number, hasta: number): number =>
    desde + Math.floor(entre0y1() * (hasta - desde + 1));
  return {
    entero,
    deEntre: <T>(cosas: readonly T[]): T => cosas[entero(0, cosas.length - 1)] as T,
    /** Unas cuantas, al menos una, en el orden en que estaban. */
    algunas: <T>(cosas: readonly T[]): readonly T[] => {
      const cuantas = entero(1, cosas.length);
      const sueltas = [...cosas];
      while (sueltas.length > cuantas) sueltas.splice(entero(0, sueltas.length - 1), 1);
      return sueltas;
    },
  };
}
