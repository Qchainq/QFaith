// Lo que se escribe de una deuda, y cómo se guarda.
//
// La tasa y el número de cuotas se guardan a medias tal como se teclean: «26,» todavía no es un
// número, y quitarle la coma no dejaría seguir.
import { z } from 'zod';

import { MONEDAS, type Moneda } from '@shared/i18n/dinero';
import { CLASES_DE_DEUDA } from '@shared/services/contenido/finanzas';

import {
  ESPACIO_PERSONAL,
  esquemaCuando,
  LARGO_DE_LA_NOTA,
  LARGO_DEL_NOMBRE,
  TASA_MAXIMA,
  TASAS,
  type ContenidoDeuda,
  type Cuando,
  type Deuda,
  type Movimiento,
} from '../models/finanzas';
import { cuotasDesde } from './comoVaLaDeuda';
import { cuandoAlGuardar } from './historiaDeVeces';
import { noVale } from './noVale';

const cantidad = z.number().int().min(0).nullable();

export const esquemaFormularioDeuda = z.object({
  tipo: z.enum(CLASES_DE_DEUDA),
  acreedor: z.string(),
  moneda: z.enum(MONEDAS),
  inicial: cantidad,
  desde: z.string(),
  valorInicial: cantidad,
  tasa: z.string(),
  tasaEs: z.enum(TASAS),
  cuota: cantidad,
  cuotas: z.string(),
  /** Las que lleva pagadas hoy, y no las que llevaba al apuntarla: son las que sabe. */
  pagadas: z.string(),
  cuando: esquemaCuando.nullable(),
  cuenta: z.string().nullable(),
  cupo: cantidad,
  nota: z.string(),
});
export type FormularioDeuda = z.infer<typeof esquemaFormularioDeuda>;

export const deudaEnBlanco = (moneda: Moneda, hoy: string): FormularioDeuda => ({
  tipo: 'prestamo',
  acreedor: '',
  moneda,
  inicial: null,
  desde: hoy,
  valorInicial: null,
  tasa: '',
  tasaEs: 'anual',
  cuota: null,
  cuotas: '',
  pagadas: '',
  cuando: null,
  cuenta: null,
  cupo: null,
  nota: '',
});

/** Como se escribe en cada idioma: «26,8» y «26.8». */
export const escribirTasa = (tasa: number, idioma: string): string => {
  const escrita = String(Math.round(tasa * 100) / 100);
  return idioma.startsWith('es') ? escrita.replace('.', ',') : escrita;
};

/** `null` si no hay nada; `undefined` si lo escrito no es una tasa. */
export function leerTasa(escrita: string): number | null | undefined {
  const limpia = escrita.replace(/[\s%]/g, '').replace(',', '.');
  if (limpia === '') return null;
  if (!/^\d*\.?\d*$/.test(limpia) || limpia === '.') return undefined;
  const tasa = Number(limpia);
  return tasa <= TASA_MAXIMA ? tasa : undefined;
}

const CUOTAS_COMO_MUCHO = 1200;
function leerCuotas(escritas: string): number | null | undefined {
  const limpias = escritas.trim();
  if (limpias === '') return null;
  const cuantas = Number(limpias);
  return /^\d+$/.test(limpias) && cuantas <= CUOTAS_COMO_MUCHO ? cuantas : undefined;
}

export const formularioDeDeuda = (
  deuda: Deuda,
  {
    cuando,
    movimientos,
    idioma,
  }: {
    readonly cuando: Cuando | null;
    readonly movimientos: readonly Movimiento[];
    readonly idioma: string;
  },
): FormularioDeuda => {
  const pagadas =
    deuda.pagadasAntes + cuotasDesde(deuda, movimientos, deuda.cuando?.primera ?? null);
  return {
    tipo: deuda.tipo,
    acreedor: deuda.acreedor,
    moneda: deuda.moneda,
    inicial: deuda.inicial,
    desde: deuda.desde,
    valorInicial: deuda.valorInicial,
    tasa: deuda.tasa === null ? '' : escribirTasa(deuda.tasa, idioma),
    tasaEs: deuda.tasaEs,
    cuota: deuda.cuota,
    cuotas: deuda.cuotas === null ? '' : String(deuda.cuotas),
    pagadas: pagadas === 0 ? '' : String(pagadas),
    cuando,
    cuenta: deuda.cuenta,
    cupo: deuda.cupo,
    nota: deuda.nota,
  };
};

export function contenidoDeDeuda(
  valores: FormularioDeuda,
  {
    hoy,
    movimientos,
    habia,
  }: {
    readonly hoy: string;
    readonly movimientos: readonly Movimiento[];
    readonly habia: { readonly deuda: Deuda; readonly mostrado: Cuando | null } | null;
  },
): ContenidoDeuda {
  const acreedor = valores.acreedor.trim();
  if (acreedor === '') noVale('finanzas.deudas.errores.sinAcreedor');
  if (acreedor.length > LARGO_DEL_NOMBRE) noVale('finanzas.deudas.errores.acreedorLargo');
  // Una tarjeta puede empezar sin deber nada. Lo demás, si no se debe nada, no es una deuda.
  if (valores.inicial === null || (valores.inicial === 0 && valores.tipo !== 'tarjeta')) {
    noVale('finanzas.deudas.errores.sinSaldo');
  }
  const tasa = leerTasa(valores.tasa);
  if (tasa === undefined) noVale('finanzas.deudas.errores.tasaRara');
  const cuotas = leerCuotas(valores.cuotas);
  const pagadas = leerCuotas(valores.pagadas);
  if (cuotas === undefined || pagadas === undefined || cuotas === 0) {
    noVale('finanzas.deudas.errores.cuotasRaras');
  }
  if (cuotas !== null && (pagadas ?? 0) > cuotas) noVale('finanzas.deudas.errores.masPagadas');
  if (valores.nota.length > LARGO_DE_LA_NOTA) noVale('finanzas.pagos.errores.notaLarga');

  const guardado = habia?.deuda.cuando ?? null;
  const mostrado = habia?.mostrado ?? null;
  const cuando =
    valores.cuando === null
      ? null
      : cuandoAlGuardar(
          valores.cuando,
          guardado === null || mostrado === null ? null : { guardado, mostrado },
          hoy,
        );
  const esTarjeta = valores.tipo === 'tarjeta';
  // Lo que se escribe son las que lleva hoy. Las que constan aquí se cuentan solas.
  const constan =
    habia === null
      ? 0
      : cuotasDesde({ ...habia.deuda, desde: valores.desde }, movimientos, cuando?.primera ?? null);
  return {
    clase: 'deuda',
    espacio: habia?.deuda.espacio ?? ESPACIO_PERSONAL,
    tipo: valores.tipo,
    acreedor,
    moneda: valores.moneda,
    valorInicial: esTarjeta || valores.valorInicial === 0 ? null : valores.valorInicial,
    inicial: valores.inicial,
    desde: valores.desde,
    tasa,
    tasaEs: valores.tasaEs,
    cuota: valores.cuota === 0 ? null : valores.cuota,
    cuotas: esTarjeta ? null : cuotas,
    pagadasAntes: Math.max(0, (pagadas ?? 0) - constan),
    cuando,
    cuenta: valores.cuenta,
    cupo: esTarjeta && valores.cupo !== 0 ? valores.cupo : null,
    recuerdo: habia?.deuda.recuerdo ?? null,
    nota: valores.nota.trim(),
  };
}

/** Para hacer las cuentas con lo que se va escribiendo, antes de guardarlo. */
export const deudaSegunSeEscribe = (
  valores: FormularioDeuda,
): Pick<Deuda, 'tasa' | 'tasaEs' | 'cuota' | 'cuando'> => ({
  tasa: leerTasa(valores.tasa) ?? null,
  tasaEs: valores.tasaEs,
  cuota: valores.cuota,
  cuando: valores.cuando,
});
