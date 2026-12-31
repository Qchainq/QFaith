// Una cuenta mientras se escribe, y lo que se guarda de ella.
import { z } from 'zod';

import { MONEDAS, type Moneda } from '@shared/i18n/dinero';
import { TIPOS_DE_CUENTA, type TipoDeCuenta } from '@shared/services/contenido/finanzas';

import {
  ESPACIO_PERSONAL,
  LARGO_DE_LA_NOTA,
  LARGO_DEL_NOMBRE,
  type ContenidoCuenta,
  type Cuenta,
  type Finanzas,
} from '../models/finanzas';

export const esquemaFormularioCuenta = z.object({
  nombre: z.string(),
  tipo: z.enum(TIPOS_DE_CUENTA),
  moneda: z.enum(MONEDAS),
  /** Lo que hay hoy en una nueva; en una de antes, con cuánto empezó. */
  inicial: z.number().nullable(),
  desde: z.string(),
  nota: z.string(),
});
export type FormularioCuenta = z.infer<typeof esquemaFormularioCuenta>;

export const formularioDeCuenta = (
  cuenta: Cuenta | undefined,
  moneda: Moneda,
  hoy: string,
): FormularioCuenta =>
  cuenta === undefined
    ? { nombre: '', tipo: 'banco', moneda, inicial: null, desde: hoy, nota: '' }
    : {
        nombre: cuenta.nombre,
        tipo: cuenta.tipo,
        moneda: cuenta.moneda,
        inicial: cuenta.inicial,
        desde: cuenta.desde,
        nota: cuenta.nota,
      };

/** Sin nombre se llama como lo que es: «Efectivo» no necesita otro. */
export const cuentaDe = (
  { nombre, tipo, moneda, inicial, desde, nota }: FormularioCuenta,
  habia: Cuenta | undefined,
  comoSeLlama: (tipo: TipoDeCuenta) => string,
): ContenidoCuenta => ({
  clase: 'cuenta',
  espacio: habia?.espacio ?? ESPACIO_PERSONAL,
  nombre: (nombre.trim() || comoSeLlama(tipo)).slice(0, LARGO_DEL_NOMBRE),
  tipo,
  moneda,
  inicial: inicial ?? 0,
  desde,
  cuadres: habia?.cuadres ?? [],
  cerrada: habia?.cerrada ?? false,
  nota: nota.trim().slice(0, LARGO_DE_LA_NOTA),
});

/**
 * Se puede cambiar de moneda mientras nada la use: con movimientos dentro, los pesos de ayer
 * pasarían a ser dólares.
 */
export const puedeCambiarDeMoneda = (
  { movimientos, deudas, ahorros, fijos }: Finanzas,
  id: string | undefined,
): boolean =>
  id === undefined ||
  !(
    movimientos.some(({ cuenta, cuentaDestino }) => cuenta === id || cuentaDestino === id) ||
    [deudas, ahorros, fijos].some((unos) => unos.some(({ cuenta }) => cuenta === id))
  );
