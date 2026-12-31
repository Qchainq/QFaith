// Lo que se escribe de un pago o de un ingreso que vuelve, y cómo se guarda.
import { z } from 'zod';

import { proximasVeces } from '@modules/agenda/models/repeticion';
import { decimalesDe, MONEDAS, type Moneda } from '@shared/i18n/dinero';
import type { Repeticion } from '@shared/services/contenido/agenda';
import {
  CLASES_DE_PAGO,
  DESTINOS_DE_DAR,
  type CategoriaDeSerie,
  type ClaseDePago,
} from '@shared/services/contenido/finanzas';

import {
  ESPACIO_PERSONAL,
  esquemaCuando,
  LARGO_DE_LA_NOTA,
  LARGO_DEL_NOMBRE,
  type ContenidoFijo,
  type Cuando,
  type Fijo,
  type Movimiento,
} from '../models/finanzas';
import { cuandoAlGuardar } from './historiaDeVeces';
import { noVale } from './noVale';

const LARGO_DE_LA_PERSONA = 120;

export const esquemaFormularioPago = z.object({
  de: z.enum(['pago', 'ingreso']),
  que: z.enum(CLASES_DE_PAGO),
  nombre: z.string(),
  valor: z.number().int().min(0).nullable(),
  varia: z.boolean(),
  moneda: z.enum(MONEDAS),
  categoria: z.string().nullable(),
  dar: z.enum(DESTINOS_DE_DAR).nullable(),
  cuenta: z.string().nullable(),
  cuando: esquemaCuando,
  persona: z.string(),
  nota: z.string(),
});
export type FormularioPago = z.infer<typeof esquemaFormularioPago>;

/** En qué se suele gastar cada una. Se propone, y se puede cambiar. */
export const CATEGORIA_DE_PAGO: Readonly<Record<ClaseDePago, CategoriaDeSerie>> = {
  arriendo: 'vivienda',
  servicios: 'servicios',
  internet: 'servicios',
  telefonia: 'servicios',
  credito: 'deudas',
  tarjeta: 'deudas',
  seguro: 'otros',
  matricula: 'educacion',
  impuestos: 'impuestos',
  suscripcion: 'entretenimiento',
  otro: 'otros',
};

/** Las que casi nunca son dos veces lo mismo. */
const SUELEN_CAMBIAR: ReadonlySet<ClaseDePago> = new Set(['servicios', 'tarjeta']);

export const cadaMes = (): Repeticion => ({
  cada: 'mes',
  intervalo: 1,
  dias: [],
  orden: null,
  hasta: null,
});

const desdeElDia = (primera: string): Cuando => ({
  primera,
  repeticion: cadaMes(),
  aviso: null,
  hora: '09:00',
  saltadas: [],
});

export const pagoEnBlanco = (
  de: FormularioPago['de'],
  moneda: Moneda,
  hoy: string,
): FormularioPago => ({
  de,
  que: 'arriendo',
  nombre: '',
  valor: null,
  varia: false,
  moneda,
  categoria: de === 'pago' ? CATEGORIA_DE_PAGO.arriendo : 'salario',
  dar: null,
  cuenta: null,
  cuando: desdeElDia(hoy),
  persona: '',
  nota: '',
});

export const alElegirClase = (
  valores: FormularioPago,
  que: ClaseDePago,
): Partial<FormularioPago> => ({
  que,
  // Lo que ya se eligió a mano no se cambia por debajo.
  ...(valores.categoria === null || valores.categoria === CATEGORIA_DE_PAGO[valores.que]
    ? { categoria: CATEGORIA_DE_PAGO[que], dar: null }
    : {}),
  ...(valores.varia === SUELEN_CAMBIAR.has(valores.que) ? { varia: SUELEN_CAMBIAR.has(que) } : {}),
});

export const alElegirDe = (
  valores: FormularioPago,
  de: FormularioPago['de'],
): Partial<FormularioPago> =>
  de === valores.de
    ? {}
    : { de, dar: null, categoria: de === 'pago' ? CATEGORIA_DE_PAGO[valores.que] : 'salario' };

/**
 * A partir de algo que ya se apuntó una vez. Empieza en ese mismo día, para que esa vez conste como
 * pagada; si ya hace de eso más de un mes, en la próxima.
 */
export function pagoDesdeMovimiento(movimiento: Movimiento, hoy: string): FormularioPago {
  const { tipo, dia, valor, categoria, dar, cuenta, moneda, descripcion, persona } = movimiento;
  const [, siguiente = dia] = proximasVeces(
    { fecha: dia, repeticion: cadaMes(), saltadas: [] },
    dia,
    2,
  );
  const [proxima = hoy] = proximasVeces(
    { fecha: dia, repeticion: cadaMes(), saltadas: [] },
    hoy > dia ? hoy : dia,
    1,
  );
  return {
    ...pagoEnBlanco(tipo === 'ingreso' ? 'ingreso' : 'pago', moneda, hoy),
    que: 'otro',
    nombre: descripcion.slice(0, LARGO_DEL_NOMBRE),
    valor: Math.abs(valor),
    categoria,
    dar,
    cuenta,
    persona,
    cuando: desdeElDia(siguiente < hoy ? proxima : dia),
  };
}

export const formularioDeFijo = (fijo: Fijo, cuando: Cuando): FormularioPago => ({
  de: fijo.de,
  que: fijo.que,
  nombre: fijo.nombre,
  valor: fijo.valor,
  varia: fijo.varia,
  moneda: fijo.moneda,
  categoria: fijo.categoria,
  dar: fijo.dar,
  cuenta: fijo.cuenta,
  cuando,
  persona: fijo.persona,
  nota: fijo.nota,
});

/** `comoSeLlama`: el nombre que tiene si no se le pone otro, que es el de su clase. */
export function contenidoDePago(
  valores: FormularioPago,
  {
    comoSeLlama,
    hoy,
    habia,
  }: {
    readonly comoSeLlama: string;
    readonly hoy: string;
    readonly habia: { readonly fijo: Fijo; readonly mostrado: Cuando } | null;
  },
): ContenidoFijo {
  const nombre = valores.nombre.trim();
  if (nombre === '' && valores.de === 'pago' && valores.que === 'otro') {
    noVale('finanzas.pagos.errores.sinNombre');
  }
  if (nombre.length > LARGO_DEL_NOMBRE) noVale('finanzas.pagos.errores.nombreLargo');
  if (valores.nota.length > LARGO_DE_LA_NOTA) noVale('finanzas.pagos.errores.notaLarga');
  if (valores.persona.trim().length > LARGO_DE_LA_PERSONA) {
    noVale('finanzas.pagos.errores.personaLarga');
  }
  // Sin saber cuánto es se puede apuntar, si se dice que cambia: se pregunta al pagarlo.
  if ((valores.valor ?? 0) === 0 && !valores.varia) noVale('finanzas.pagos.errores.sinValor');
  const { persona, nota, valor, ...resto } = valores;
  return {
    clase: 'fijo',
    espacio: habia?.fijo.espacio ?? ESPACIO_PERSONAL,
    ...resto,
    nombre: nombre === '' ? comoSeLlama : nombre,
    valor: valor === 0 ? null : valor,
    dar: valores.categoria === 'generosidad' ? valores.dar : null,
    cuando: cuandoAlGuardar(
      valores.cuando,
      habia === null ? null : { guardado: habia.fijo.cuando, mostrado: habia.mostrado },
      hoy,
    ),
    enPausa: habia?.fijo.enPausa ?? false,
    persona: persona.trim(),
    nota: nota.trim(),
  };
}

/** Lo mismo que hay escrito, en otra moneda: «45.000» sigue siendo 45.000. */
export function enOtraMoneda(valor: number | null, de: Moneda, a: Moneda): number | null {
  if (valor === null) return null;
  return Math.round(valor * 10 ** (decimalesDe(a) - decimalesDe(de)));
}
