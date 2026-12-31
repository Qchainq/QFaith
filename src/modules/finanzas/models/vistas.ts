// Las pantallas del módulo, y a cuál lleva lo que se pide desde fuera.
//
// El módulo es uno solo por fuera y tiene dentro una pila: de una deuda se va a su pago, y al
// cerrarlo se vuelve a la deuda.
import type { TipoDeMovimiento } from '@shared/services/contenido/finanzas';

import { leerClave, leerClaveDeParte, leerClaveDeTema, type Parte } from './clave';
import type { Finanzas } from './finanzas';

/** Qué movimientos se enseñan. Lo que no se dice, no filtra. */
export interface FiltroDeMovimientos {
  readonly tipo?: TipoDeMovimiento;
  readonly cuenta?: string;
  /** De un gasto o de un ingreso. La de un pago es «deudas». */
  readonly categoria?: string;
  readonly deudaId?: string;
  readonly ahorroId?: string;
  readonly etiqueta?: string;
  readonly persona?: string;
  /** `AAAA-MM`. */
  readonly mes?: string;
  /** Lo que se buscaba: al volver de uno, la lista sigue como estaba. */
  readonly palabras?: string;
}

export type Vista =
  | { readonly nombre: 'resumen' }
  | { readonly nombre: 'primerosPasos' }
  | { readonly nombre: 'movimientos'; readonly filtro?: FiltroDeMovimientos }
  | { readonly nombre: 'movimiento'; readonly id: string }
  | { readonly nombre: 'cuentas' }
  | { readonly nombre: 'cuenta'; readonly id: string }
  | { readonly nombre: 'cuadrar'; readonly id: string }
  | { readonly nombre: 'presupuesto'; readonly mes?: string }
  | { readonly nombre: 'generosidad' }
  | { readonly nombre: 'informes'; readonly mes?: string }
  | { readonly nombre: 'pagos' }
  /**
   * Un pago o un ingreso fijo. La cuota de una deuda se ve en su deuda. `dia`: por qué vez se ha
   * preguntado, desde la agenda o desde un aviso.
   */
  | { readonly nombre: 'pago'; readonly id: string; readonly dia?: string }
  | { readonly nombre: 'deudas' }
  | { readonly nombre: 'deuda'; readonly id: string; readonly dia?: string }
  | { readonly nombre: 'planDeDeudas' }
  | { readonly nombre: 'ahorros' }
  | { readonly nombre: 'ahorro'; readonly id: string; readonly dia?: string }
  | { readonly nombre: 'mayordomia' }
  | { readonly nombre: 'tema'; readonly tema: string }
  | { readonly nombre: 'ajustes' }
  | { readonly nombre: 'categorias' }
  /** Un formulario, dicho por su clave (`claveDe`). */
  | { readonly nombre: 'escribir'; readonly clave: string }
  /** Haber saldado una deuda o cumplido un ahorro, en el Memorial. */
  | { readonly nombre: 'recordar'; readonly que: 'deuda' | 'ahorro'; readonly id: string }
  /** Lo que se pidió desde fuera ya no está: se borró, o aún no ha llegado a este teléfono. */
  | { readonly nombre: 'noEsta' };

export type NombreDeVista = Vista['nombre'];
export type VistaDe<N extends NombreDeVista> = Extract<Vista, { readonly nombre: N }>;

const DE_LA_PARTE: Readonly<Record<Parte, Vista>> = {
  movimientos: { nombre: 'movimientos' },
  cuentas: { nombre: 'cuentas' },
  presupuesto: { nombre: 'presupuesto' },
  pagos: { nombre: 'pagos' },
  deudas: { nombre: 'deudas' },
  ahorros: { nombre: 'ahorros' },
  generosidad: { nombre: 'generosidad' },
  informes: { nombre: 'informes' },
  mayordomia: { nombre: 'mayordomia' },
};

/** Algo ya guardado, por su identificador. */
export function vistaDe(id: string, finanzas: Finanzas, dia?: string): Vista {
  const suDia = dia === undefined ? {} : { dia };
  const esta = (unos: readonly { readonly id: string }[]) => unos.some((uno) => uno.id === id);
  if (esta(finanzas.movimientos)) return { nombre: 'movimiento', id };
  if (esta(finanzas.deudas)) return { nombre: 'deuda', id, ...suDia };
  if (esta(finanzas.ahorros)) return { nombre: 'ahorro', id, ...suDia };
  if (esta(finanzas.fijos)) return { nombre: 'pago', id, ...suDia };
  if (esta(finanzas.cuentas)) return { nombre: 'cuenta', id };
  const presupuesto = finanzas.presupuestos.find((uno) => uno.id === id);
  return presupuesto === undefined
    ? { nombre: 'noEsta' }
    : { nombre: 'presupuesto', mes: presupuesto.mes };
}

/** A dónde lleva una clave que viene de fuera. */
export function vistaDeClave(clave: string, finanzas: Finanzas, dia?: string): Vista {
  const tema = leerClaveDeTema(clave);
  if (tema !== null) return { nombre: 'tema', tema };
  const parte = leerClaveDeParte(clave);
  if (parte !== null) return DE_LA_PARTE[parte];
  if (leerClave(clave) !== null) return { nombre: 'escribir', clave };
  return vistaDe(clave, finanzas, dia);
}
