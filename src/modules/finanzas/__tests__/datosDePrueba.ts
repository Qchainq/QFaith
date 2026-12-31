// Unas finanzas inventadas para las pruebas (invariante 15).
import type {
  Ahorro,
  Cuenta,
  Deuda,
  Fijo,
  Finanzas,
  Movimiento,
  Presupuesto,
} from '../models/finanzas';
import { ESPACIO_PERSONAL, SIN_FINANZAS } from '../models/finanzas';

const guardado = (id: string, dia: string) => ({
  id,
  creadoEn: `${dia}T12:00:00.000Z`,
  actualizadoEn: `${dia}T12:00:00.000Z`,
});
const comun = { espacio: ESPACIO_PERSONAL, moneda: 'COP', nota: '' } as const;
let cuantos = 0;

export const cuenta = (id: string, suyo: Partial<Cuenta> = {}): Cuenta => ({
  ...comun,
  clase: 'cuenta',
  nombre: id,
  tipo: 'banco',
  inicial: 0,
  desde: '2026-01-01',
  cuadres: [],
  cerrada: false,
  ...guardado(id, '2026-01-01'),
  ...suyo,
});

/** Cada uno, un poco después que el anterior: el orden del mismo día es en el que se apuntan. */
export function movimiento(
  tipo: Movimiento['tipo'],
  valor: number,
  dia: string,
  suyo: Partial<Movimiento> = {},
): Movimiento {
  cuantos += 1;
  const cuando = `${dia}T12:00:00.${String(cuantos % 1000).padStart(3, '0')}Z`;
  return {
    ...comun,
    clase: 'movimiento',
    tipo,
    valor,
    dia,
    categoria: null,
    cuenta: null,
    cuentaDestino: null,
    valorDestino: null,
    deudaId: null,
    interes: 0,
    ahorroId: null,
    dar: null,
    descripcion: '',
    etiquetas: [],
    persona: '',
    origen: null,
    cambios: [],
    id: `m${cuantos}`,
    creadoEn: cuando,
    actualizadoEn: cuando,
    ...suyo,
  };
}

export const CADA_MES = { cada: 'mes', intervalo: 1, dias: [], orden: null, hasta: null } as const;

export const cuando = (primera: string, suyo: Partial<Fijo['cuando']> = {}): Fijo['cuando'] => ({
  primera,
  repeticion: { ...CADA_MES, dias: [] },
  aviso: null,
  hora: '09:00',
  saltadas: [],
  ...suyo,
});

export const fijo = (id: string, suyo: Partial<Fijo> = {}): Fijo => ({
  ...comun,
  clase: 'fijo',
  de: 'pago',
  que: 'arriendo',
  nombre: id,
  valor: 1_000_000,
  varia: false,
  categoria: 'vivienda',
  dar: null,
  cuenta: null,
  cuando: cuando('2026-01-05'),
  enPausa: false,
  persona: '',
  ...guardado(id, '2026-01-01'),
  ...suyo,
});

export const deuda = (id: string, suyo: Partial<Deuda> = {}): Deuda => ({
  ...comun,
  clase: 'deuda',
  tipo: 'prestamo',
  acreedor: id,
  valorInicial: null,
  inicial: 1_000_000,
  desde: '2026-01-01',
  tasa: null,
  tasaEs: 'anual',
  cuota: null,
  cuotas: null,
  pagadasAntes: 0,
  cuando: null,
  cuenta: null,
  cupo: null,
  recuerdo: null,
  ...guardado(id, '2026-01-01'),
  ...suyo,
});

export const ahorro = (id: string, suyo: Partial<Ahorro> = {}): Ahorro => ({
  ...comun,
  clase: 'ahorro',
  para: 'otro',
  nombre: id,
  objetivo: null,
  fecha: null,
  cuenta: null,
  inicial: 0,
  desde: '2026-01-01',
  aporte: null,
  cuando: null,
  cerrado: false,
  recuerdo: null,
  ...guardado(id, '2026-01-01'),
  ...suyo,
});

export const presupuesto = (mes: string, suyo: Partial<Presupuesto> = {}): Presupuesto => ({
  clase: 'presupuesto',
  espacio: ESPACIO_PERSONAL,
  moneda: 'COP',
  mes,
  ingreso: null,
  lineas: [],
  soloEsteMes: [],
  ...guardado(`p${mes}`, `${mes}-01`),
  ...suyo,
});

export const finanzas = (suyas: Partial<Finanzas>): Finanzas => ({ ...SIN_FINANZAS, ...suyas });
