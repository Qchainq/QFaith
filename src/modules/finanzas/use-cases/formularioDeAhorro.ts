// Lo que se escribe de un ahorro, y cómo se guarda. Y cuánto podría ser un fondo de emergencia.
import { z } from 'zod';

import { MONEDAS, type Moneda } from '@shared/i18n/dinero';
import { PARA_QUE_SE_AHORRA, type ParaQueSeAhorra } from '@shared/services/contenido/finanzas';

import {
  ESPACIO_PERSONAL,
  esquemaCuando,
  LARGO_DE_LA_NOTA,
  LARGO_DEL_NOMBRE,
  type Ahorro,
  type ContenidoAhorro,
  type Cuando,
} from '../models/finanzas';
import { comoVaElAhorro, type ComoVaUnAhorro } from './ahorros';
import { cuandoAlGuardar } from './historiaDeVeces';
import { noVale } from './noVale';
import { aOjo } from './porMoneda';

const cantidad = z.number().int().min(0).nullable();

export const esquemaFormularioAhorro = z.object({
  /** `null` mientras no se ha elegido: es lo primero que se pregunta. */
  para: z.enum(PARA_QUE_SE_AHORRA).nullable(),
  nombre: z.string(),
  moneda: z.enum(MONEDAS),
  objetivo: cantidad,
  fecha: z.string(),
  cuenta: z.string().nullable(),
  inicial: cantidad,
  desde: z.string(),
  aporte: cantidad,
  cuando: esquemaCuando.nullable(),
  nota: z.string(),
});
export type FormularioAhorro = z.infer<typeof esquemaFormularioAhorro>;

export const ahorroEnBlanco = (
  para: ParaQueSeAhorra | null,
  moneda: Moneda,
  hoy: string,
): FormularioAhorro => ({
  para,
  nombre: '',
  moneda,
  objetivo: null,
  fecha: '',
  cuenta: null,
  inicial: null,
  desde: hoy,
  aporte: null,
  cuando: null,
  nota: '',
});

export const formularioDeAhorro = (ahorro: Ahorro, cuando: Cuando | null): FormularioAhorro => ({
  para: ahorro.para,
  nombre: ahorro.nombre,
  moneda: ahorro.moneda,
  objetivo: ahorro.objetivo,
  fecha: ahorro.fecha ?? '',
  cuenta: ahorro.cuenta,
  inicial: ahorro.inicial === 0 ? null : ahorro.inicial,
  desde: ahorro.desde,
  aporte: ahorro.aporte,
  cuando,
  nota: ahorro.nota,
});

export function contenidoDeAhorro(
  valores: FormularioAhorro,
  {
    comoSeLlama,
    hoy,
    habia,
  }: {
    /** El nombre que tiene si no se le pone otro: el de para qué es. */
    readonly comoSeLlama: string;
    readonly hoy: string;
    readonly habia: { readonly ahorro: Ahorro; readonly mostrado: Cuando | null } | null;
  },
): ContenidoAhorro {
  const { para } = valores;
  const nombre = valores.nombre.trim();
  if (para === null || (nombre === '' && para === 'otro')) {
    noVale('finanzas.ahorros.errores.sinNombre');
  }
  if (nombre.length > LARGO_DEL_NOMBRE) noVale('finanzas.pagos.errores.nombreLargo');
  if (valores.nota.length > LARGO_DE_LA_NOTA) noVale('finanzas.pagos.errores.notaLarga');
  const guardado = habia?.ahorro.cuando ?? null;
  const mostrado = habia?.mostrado ?? null;
  return {
    clase: 'ahorro',
    espacio: habia?.ahorro.espacio ?? ESPACIO_PERSONAL,
    para,
    nombre: nombre === '' ? comoSeLlama : nombre,
    moneda: valores.moneda,
    objetivo: valores.objetivo === 0 ? null : valores.objetivo,
    fecha: valores.fecha === '' ? null : valores.fecha,
    cuenta: valores.cuenta,
    inicial: valores.inicial ?? 0,
    desde: valores.desde,
    aporte: valores.aporte === 0 ? null : valores.aporte,
    cuando:
      valores.cuando === null
        ? null
        : cuandoAlGuardar(
            valores.cuando,
            guardado === null || mostrado === null ? null : { guardado, mostrado },
            hoy,
          ),
    cerrado: habia?.ahorro.cerrado ?? false,
    recuerdo: habia?.ahorro.recuerdo ?? null,
    nota: valores.nota.trim(),
  };
}

/** Cómo iría con lo que se va escribiendo. `apartado`: lo que consta, si ya existía. */
export const comoIria = (
  { objetivo, fecha, aporte, cuando, inicial }: FormularioAhorro,
  apartado: number | null,
  hoy: string,
): ComoVaUnAhorro =>
  comoVaElAhorro(
    { objetivo, fecha: fecha === '' ? null : fecha, aporte, cuando },
    apartado ?? inicial ?? 0,
    hoy,
  );

/** De cuántos meses se suele hablar en un fondo de emergencia. Es una referencia, no una regla. */
export const MESES_DE_EMERGENCIA = [1, 3, 6] as const;

export const fondoPara = (alMes: number, meses: number): number => aOjo(alMes * meses);
