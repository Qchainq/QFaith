// Un movimiento mientras se escribe: con qué se empieza y qué arrastra cada cambio. Lo que se guarda
// de él está en `movimientoEscrito`.
//
// En el formulario cabe todo lo que puede llevar cualquier tipo: así, pasar de «Gasto» a
// «Traspaso» y volver no borra nada. Al guardar solo va lo que ese tipo tiene.
import { z } from 'zod';

import { decimalesDe, MONEDAS, VALOR_MAXIMO, type Moneda } from '@shared/i18n/dinero';
import {
  CATEGORIAS_DE_GASTO,
  CATEGORIAS_DE_INGRESO,
  DESTINOS_DE_DAR,
  TIPOS_DE_MOVIMIENTO,
  type TipoDeMovimiento,
} from '@shared/services/contenido/finanzas';

import type { ComoEmpieza } from '../models/clave';
import {
  esquemaCuando,
  LARGO_DE_LA_DESCRIPCION,
  type ContenidoMovimiento,
  type Cuando,
  type Finanzas,
} from '../models/finanzas';
import { movimientoEnBlanco } from './apuntar';
import type { GastoEntendido } from './entenderGasto';
import { interesDe } from './interes';
import type { Libro } from './libro';

/** Lo que en el formulario va en una línea, separado por comas. */
export const enPartes = (linea: string): string[] =>
  linea
    .split(',')
    .map((parte) => parte.trim())
    .filter((parte) => parte !== '');

const deOtraCosa = z.string().nullable();
const cifra = z.number().nullable();

export const esquemaFormularioMovimiento = z.object({
  /** El suyo, también antes de guardarse: de él cuelga el recibo. */
  id: z.string(),
  conAdjuntos: z.boolean(),
  /** «Gasté 45.000 pesos en mercado». */
  frase: z.string(),
  tipo: z.enum(TIPOS_DE_MOVIMIENTO),
  valor: cifra,
  dia: z.string(),
  categoria: deOtraCosa,
  cuenta: deOtraCosa,
  moneda: z.enum(MONEDAS),
  cuentaDestino: deOtraCosa,
  valorDestino: cifra,
  deudaId: deOtraCosa,
  /** `null` mientras no se cambie el que se propone. */
  interes: cifra,
  interesSuyo: z.boolean(),
  ahorroId: deOtraCosa,
  dar: z.enum(DESTINOS_DE_DAR).nullable(),
  descripcion: z.string(),
  nota: z.string(),
  /** En una línea, separadas por comas: ver `enPartes`. */
  etiquetas: z.string(),
  persona: z.string(),
  repite: z.boolean(),
  cuando: esquemaCuando,
});
export type FormularioMovimiento = z.infer<typeof esquemaFormularioMovimiento>;

export type LoSuyo = Pick<Finanzas, 'ajustes' | 'cuentas' | 'deudas' | 'ahorros'>;

export const uno = <T extends { readonly id: string }>(unos: readonly T[], id: string | null) =>
  unos.find((este) => este.id === id);

// ── En qué moneda va cada parte ──────────────────────────────────────────

/**
 * La de la cuenta de la que sale. Sin cuenta, la de la deuda o el ahorro del que es. `undefined` si
 * no la dice nada: entonces se puede elegir.
 */
export function monedaQueManda(
  { tipo, cuenta, deudaId, ahorroId }: FormularioMovimiento,
  { cuentas, deudas, ahorros }: LoSuyo,
): Moneda | undefined {
  const deLaCuenta = uno(cuentas, cuenta)?.moneda;
  if (deLaCuenta !== undefined) return deLaCuenta;
  const conDeuda = tipo === 'pago' || tipo === 'prestamo' || tipo === 'gasto';
  const conAhorro = tipo === 'aporte' || tipo === 'retiro' || tipo === 'gasto';
  return (
    (conDeuda ? uno(deudas, deudaId)?.moneda : undefined) ??
    (conAhorro ? uno(ahorros, ahorroId)?.moneda : undefined)
  );
}

export const monedaDe = (valores: FormularioMovimiento, suyo: LoSuyo): Moneda =>
  monedaQueManda(valores, suyo) ?? valores.moneda;

/** La de la otra parte, si es otra: entonces hay que decir cuánto llegó. */
export function monedaDelOtroLado(valores: FormularioMovimiento, suyo: LoSuyo): Moneda | null {
  const { tipo, cuentaDestino, deudaId, ahorroId } = valores;
  const otra = {
    traspaso: uno(suyo.cuentas, cuentaDestino)?.moneda,
    aporte: uno(suyo.ahorros, ahorroId)?.moneda,
    retiro: uno(suyo.ahorros, ahorroId)?.moneda,
    pago: uno(suyo.deudas, deudaId)?.moneda,
    prestamo: uno(suyo.deudas, deudaId)?.moneda,
    gasto: uno(suyo.ahorros, ahorroId)?.moneda,
    ingreso: undefined,
    ajuste: undefined,
  }[tipo];
  return otra === undefined || otra === monedaDe(valores, suyo) ? null : otra;
}

/** Lo que se ha escrito, «20», sigue siendo veinte aunque ahora sean dólares. */
export const enOtraMoneda = (valor: number, de: Moneda, a: Moneda): number =>
  Math.min(VALOR_MAXIMO, Math.round(valor * 10 ** (decimalesDe(a) - decimalesDe(de))));

// ── Cambiar algo ─────────────────────────────────────────────────────────

const esDeIngreso = (categoria: string, { ajustes }: LoSuyo): boolean =>
  CATEGORIAS_DE_INGRESO.some((una) => una === categoria) ||
  ajustes.categorias.some(({ id, de }) => id === categoria && de === 'ingreso');
const esDeGasto = (categoria: string, { ajustes }: LoSuyo): boolean =>
  CATEGORIAS_DE_GASTO.some((una) => una === categoria) ||
  ajustes.categorias.some(({ id, de }) => id === categoria && de === 'gasto');

/** Lo que cambia, y lo que cambia con ello: la moneda, y lo que ya no tiene sentido. */
export function alCambiar(
  antes: FormularioMovimiento,
  cambio: Partial<FormularioMovimiento>,
  suyo: LoSuyo,
): Partial<FormularioMovimiento> {
  const despues = { ...antes, ...cambio };
  const con: Partial<FormularioMovimiento> = { ...cambio };
  const { tipo, categoria } = despues;
  if (categoria !== null) {
    const sirve =
      tipo === 'ingreso'
        ? esDeIngreso(categoria, suyo)
        : tipo !== 'gasto' || esDeGasto(categoria, suyo);
    if (!sirve) con.categoria = null;
  }
  // La fecha de la primera vez va con la del movimiento, mientras no se le ponga otra.
  if (cambio.dia !== undefined && antes.cuando.primera === antes.dia) {
    con.cuando = { ...despues.cuando, primera: cambio.dia };
  }
  // Con otra deuda, el interés que se puso para la de antes no vale.
  if (cambio.deudaId !== undefined && cambio.deudaId !== antes.deudaId) {
    con.interes = null;
    con.interesSuyo = false;
  }
  const era = monedaDe(antes, suyo);
  const es = monedaDe(despues, suyo);
  if (era !== es) {
    con.moneda = es;
    if (cambio.valor === undefined && antes.valor !== null) {
      con.valor = enOtraMoneda(antes.valor, era, es);
    }
  }
  const eraAlla = monedaDelOtroLado(antes, suyo);
  const esAlla = monedaDelOtroLado(despues, suyo);
  if (eraAlla !== null && esAlla !== null && eraAlla !== esAlla && antes.valorDestino !== null) {
    con.valorDestino = enOtraMoneda(antes.valorDestino, eraAlla, esAlla);
  }
  return con;
}

// ── Con qué se empieza ───────────────────────────────────────────────────

const cadaMes = (primera: string): Cuando => ({
  primera,
  repeticion: { cada: 'mes', intervalo: 1, dias: [], orden: null, hasta: null },
  aviso: null,
  hora: '09:00',
  saltadas: [],
});

/** Lo guardado, como se escribe. */
export const formularioDe = (movimiento: ContenidoMovimiento): FormularioMovimiento => ({
  id: '',
  conAdjuntos: false,
  frase: '',
  tipo: movimiento.tipo,
  valor: movimiento.valor === 0 ? null : movimiento.valor,
  dia: movimiento.dia,
  categoria: movimiento.categoria,
  cuenta: movimiento.cuenta,
  moneda: movimiento.moneda,
  cuentaDestino: movimiento.cuentaDestino,
  valorDestino: movimiento.valorDestino,
  deudaId: movimiento.deudaId,
  interes: movimiento.tipo === 'pago' ? movimiento.interes : null,
  interesSuyo: movimiento.tipo === 'pago' && movimiento.valor !== 0,
  ahorroId: movimiento.ahorroId,
  dar: movimiento.dar,
  descripcion: movimiento.descripcion,
  nota: movimiento.nota,
  etiquetas: movimiento.etiquetas.join(', '),
  persona: movimiento.persona,
  repite: false,
  cuando: cadaMes(movimiento.dia),
});

/**
 * De qué cuenta sale normalmente: la única que hay o, si hay más, la de la última vez. Se ve
 * puesta, y se cambia con un toque.
 */
function laDeSiempre({ cuentas, movimientos }: Finanzas, tipo: TipoDeMovimiento): string | null {
  const abiertas = cuentas.filter(({ cerrada }) => !cerrada);
  if (abiertas.length === 1) return abiertas[0]?.id ?? null;
  const ultima = movimientos.find((este) => este.tipo === tipo)?.cuenta ?? null;
  return abiertas.some(({ id }) => id === ultima) ? ultima : null;
}

const TIPO_DE: Readonly<Partial<Record<ComoEmpieza, TipoDeMovimiento>>> = {
  ingreso: 'ingreso',
  traspaso: 'traspaso',
  aporte: 'aporte',
  retiro: 'retiro',
  pago: 'pago',
  prestamo: 'prestamo',
};

/** Uno nuevo, según por dónde se haya llegado. */
export function formularioNuevo(
  { como, sobre }: { readonly como: ComoEmpieza | null; readonly sobre: string | null },
  finanzas: Finanzas,
  libro: Libro,
  hoy: string,
): FormularioMovimiento {
  const deQuien = como === 'igual' ? uno(finanzas.movimientos, sobre) : undefined;
  if (deQuien !== undefined) {
    // El interés se vuelve a calcular: se debe menos que la otra vez.
    return { ...formularioDe({ ...deQuien, dia: hoy }), interes: null, interesSuyo: false };
  }
  const tipo = (como === null ? undefined : TIPO_DE[como]) ?? 'gasto';
  const deuda = uno(finanzas.deudas, sobre);
  const ahorro = uno(finanzas.ahorros, sobre);
  const cuenta = uno(finanzas.cuentas, sobre)?.id;
  const conTarjeta = tipo === 'gasto' && deuda !== undefined;

  const enBlanco = formularioDe(
    movimientoEnBlanco(finanzas.ajustes.moneda, hoy, {
      tipo,
      categoria: como === 'dar' ? 'generosidad' : null,
      cuenta: conTarjeta
        ? null
        : (cuenta ??
          (tipo === 'pago' ? deuda?.cuenta : como === 'usar' ? ahorro?.cuenta : undefined) ??
          laDeSiempre(finanzas, tipo)),
      deudaId: deuda?.id ?? null,
      ahorroId: ahorro?.id ?? null,
    }),
  );
  const valores = { ...enBlanco, moneda: monedaDe(enBlanco, finanzas) };
  // Lo que se suele pagar o apartar ya va puesto: casi siempre es eso.
  const propuesto =
    tipo === 'pago' && deuda !== undefined && deuda.cuota !== null
      ? Math.min(deuda.cuota, debeAhora(deuda.id, libro) + interesDeTodo(deuda, libro))
      : tipo === 'aporte'
        ? (ahorro?.aporte ?? null)
        : null;
  const enSuMoneda = (deuda ?? ahorro)?.moneda === valores.moneda;
  return { ...valores, valor: enSuMoneda && propuesto !== 0 ? propuesto : null };
}

const debeAhora = (deudaId: string, libro: Pick<Libro, 'deudas'>): number =>
  Math.max(0, libro.deudas.get(deudaId) ?? 0);
const interesDeTodo = (deuda: Finanzas['deudas'][number], libro: Pick<Libro, 'deudas'>): number =>
  interesDe(deuda, debeAhora(deuda.id, libro), Number.MAX_SAFE_INTEGER);

/** De lo que se paga, cuánto serían intereses según su tasa. Se enseña y se puede corregir. */
export function interesPropuesto(
  { tipo, valor, valorDestino, deudaId }: FormularioMovimiento,
  { deudas }: Pick<Finanzas, 'deudas'>,
  libro: Pick<Libro, 'deudas'>,
): number {
  const deuda = uno(deudas, deudaId);
  const pagado = valorDestino ?? valor;
  if (tipo !== 'pago' || deuda === undefined || pagado === null) return 0;
  return interesDe(deuda, debeAhora(deuda.id, libro), pagado);
}

// ── Lo entendido de una frase ────────────────────────────────────────────

/** Lo que la frase dice manda; de lo que no dice se queda lo que hubiera. */
export function conLoEntendido(
  valores: FormularioMovimiento,
  entendido: GastoEntendido,
  suyo: LoSuyo,
): Partial<FormularioMovimiento> {
  const tipo = entendido.tipo ?? valores.tipo;
  const dicha = entendido.moneda;
  // «20 dólares» no salen de una cuenta en pesos: se elige la que sea.
  const suCuenta = entendido.cuenta ?? (entendido.deudaId === null ? valores.cuenta : null);
  const deLaOtra = tipo === 'traspaso' && suCuenta === entendido.cuentaDestino;
  const cuadra =
    dicha === null || suCuenta === null || uno(suyo.cuentas, suCuenta)?.moneda === dicha;
  const cambio: FormularioMovimiento = {
    ...valores,
    tipo,
    dia: entendido.dia ?? valores.dia,
    categoria: entendido.categoria,
    dar: entendido.dar,
    cuenta: cuadra && !deLaOtra ? suCuenta : null,
    moneda: dicha ?? valores.moneda,
    cuentaDestino: entendido.cuentaDestino,
    deudaId: entendido.deudaId,
    ahorroId: entendido.ahorroId,
    descripcion: entendido.descripcion.slice(0, LARGO_DE_LA_DESCRIPCION),
  };
  const moneda = monedaDe(cambio, suyo);
  return {
    ...cambio,
    moneda,
    valor:
      entendido.valor === null
        ? null
        : enOtraMoneda(entendido.valor, dicha ?? suyo.ajustes.moneda, moneda),
  };
}
