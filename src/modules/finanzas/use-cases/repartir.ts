// Lo guardado, cada cosa en su sitio y en su orden.
import type { Guardado } from '@shared/services/contenido/repositorioCifrado';

import {
  AJUSTES_DE_SERIE,
  type Ahorro,
  type Ajustes,
  type ContenidoFinanzas,
  type Cuenta,
  type Deuda,
  type Fijo,
  type Finanzas,
  type Movimiento,
  type Presupuesto,
} from '../models/finanzas';
import { enOrden } from './libro';

export function repartir(todos: readonly Guardado<ContenidoFinanzas>[]): Finanzas {
  let ajustes: Ajustes = AJUSTES_DE_SERIE;
  const cuentas: Cuenta[] = [];
  const movimientos: Movimiento[] = [];
  const fijos: Fijo[] = [];
  const presupuestos: Presupuesto[] = [];
  const deudas: Deuda[] = [];
  const ahorros: Ahorro[] = [];
  for (const uno of todos) {
    switch (uno.clase) {
      case 'ajustes':
        ajustes = uno;
        break;
      case 'cuenta':
        cuentas.push(uno);
        break;
      case 'movimiento':
        movimientos.push(uno);
        break;
      case 'fijo':
        fijos.push(uno);
        break;
      case 'presupuesto':
        presupuestos.push(uno);
        break;
      case 'deuda':
        deudas.push(uno);
        break;
      case 'ahorro':
        ahorros.push(uno);
        break;
    }
  }
  const porAntiguedad = (
    una: { readonly creadoEn: string; readonly id: string },
    otra: { readonly creadoEn: string; readonly id: string },
  ): number => una.creadoEn.localeCompare(otra.creadoEn) || una.id.localeCompare(otra.id);
  return {
    ajustes,
    cuentas: cuentas.sort(porAntiguedad),
    movimientos: movimientos.sort((uno, otro) => enOrden(otro, uno)),
    fijos: fijos.sort(porAntiguedad),
    presupuestos: presupuestos.sort((uno, otro) => otro.mes.localeCompare(uno.mes)),
    deudas: deudas.sort(porAntiguedad),
    ahorros: ahorros.sort(porAntiguedad),
  };
}
