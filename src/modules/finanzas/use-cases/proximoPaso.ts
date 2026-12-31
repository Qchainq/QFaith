// Un solo paso siguiente, y no una lista de cosas por hacer.
//
// Manda lo que la persona dijo que quería primero. Detrás va lo que hace que lo demás sirva: sin
// nada apuntado no hay de qué hablar, y sin cuentas no se sabe cuánto queda.
import { diasEntre } from '@modules/agenda/models/repeticion';

import type { Finanzas, QueSeQuierePrimero } from '../models/finanzas';
import { TEMAS, type IdDeTema } from '../models/temas';
import { losDeLaCuenta, ultimoCuadre } from './lasCuentas';
import type { Libro } from './libro';
import { temaParaAhora } from './quePuedesHacer';

type PasoSencillo = 'movimiento' | 'cuenta' | 'presupuesto' | 'deuda' | 'plan' | 'ahorro';
export type Paso =
  | { readonly paso: PasoSencillo }
  | { readonly paso: 'cuadrar'; readonly cuenta: string; readonly nombre: string }
  | { readonly paso: 'tema'; readonly tema: IdDeTema };

const EN_ORDEN: Readonly<Record<QueSeQuierePrimero, readonly PasoSencillo[]>> = {
  registrar: ['movimiento', 'cuenta', 'presupuesto', 'plan', 'ahorro'],
  presupuesto: ['presupuesto', 'movimiento', 'cuenta', 'plan', 'ahorro'],
  deudas: ['deuda', 'plan', 'movimiento', 'cuenta', 'presupuesto', 'ahorro'],
  ahorro: ['ahorro', 'movimiento', 'cuenta', 'presupuesto', 'plan'],
};

/** Cada cuánto conviene comparar con el banco: una vez al mes. */
const DIAS_ENTRE_CUADRES = 30;

export function proximoPaso(finanzas: Finanzas, libro: Libro, hoy: string): Paso | null {
  const { ajustes, cuentas, movimientos, presupuestos, deudas, ahorros } = finanzas;
  const porPagar = deudas.filter(({ id }) => (libro.deudas.get(id) ?? 0) > 0);
  const haceFalta: Readonly<Record<PasoSencillo, boolean>> = {
    movimiento: movimientos.length === 0,
    cuenta: cuentas.length === 0,
    presupuesto: presupuestos.length === 0,
    // Solo sale si dijo que quería salir de ellas: a quien no debe nada no se le pregunta.
    deuda: deudas.length === 0,
    // Con una sola no hay por cuál empezar.
    plan: porPagar.length > 1 && ajustes.metodo === null,
    ahorro: ahorros.length === 0,
  };
  const sencillo = EN_ORDEN[ajustes.primero ?? 'registrar'].find((paso) => haceFalta[paso]);
  if (sencillo !== undefined) return { paso: sencillo };

  for (const cuenta of cuentas) {
    if (cuenta.cerrada) continue;
    const desde = ultimoCuadre(cuenta)?.dia ?? cuenta.desde;
    if (diasEntre(desde, hoy) < DIAS_ENTRE_CUADRES) continue;
    const { suyos } = losDeLaCuenta(movimientos, cuenta);
    // Sin nada nuevo desde entonces, no hay qué comparar.
    if (suyos.some(({ dia }) => dia >= desde)) {
      return { paso: 'cuadrar', cuenta: cuenta.id, nombre: cuenta.nombre };
    }
  }
  const porLeer = temaParaAhora(finanzas, libro);
  return porLeer === null ? null : { paso: 'tema', tema: porLeer.id };
}

/** El tema de hoy: uno distinto cada día, y el mismo durante todo el día. */
export function temaDelDia(hoy: string): (typeof TEMAS)[number] {
  const dias = diasEntre('2026-01-01', hoy);
  return TEMAS[((dias % TEMAS.length) + TEMAS.length) % TEMAS.length] ?? TEMAS[0];
}
