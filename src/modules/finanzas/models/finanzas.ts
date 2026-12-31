// Lo que se guarda de las finanzas de alguien.
//
// **Va cifrado entero, también qué es cada cosa** (migración 0048): cuánto gana, a quién le debe y
// cuánto da son suyos, y ni la empresa ni su iglesia tienen por qué saber ni que hay algo.
//
// Lo escrito y las cifras no llevan `catch`: si un valor no se entendiera y se diera por cero, las
// cuentas dirían mentira sin que nadie lo supiera. Es mejor que no se abra, que se dice
// (invariante 5). Lo demás sí lo lleva, y se pierde eso y no el movimiento entero.
import { z } from 'zod';

import { MONEDA_DE_SERIE, MONEDAS, VALOR_MAXIMO } from '@shared/i18n/dinero';
import {
  esquemaAntelacion,
  esquemaDia,
  esquemaHora,
  esquemaRepeticion,
} from '@shared/services/contenido/agenda';
import {
  CLASES_DE_DEUDA,
  CLASES_DE_PAGO,
  DESTINOS_DE_DAR,
  PARA_QUE_SE_AHORRA,
  TIPOS_DE_CUENTA,
  TIPOS_DE_MOVIMIENTO,
} from '@shared/services/contenido/finanzas';
import type { Guardado } from '@shared/services/contenido/repositorioCifrado';

export const LARGO_DEL_NOMBRE = 80;
export const LARGO_DE_LA_DESCRIPCION = 200;
export const LARGO_DE_LA_NOTA = 5000;
export const LARGO_DE_ETIQUETA = 40;
export const MAXIMO_DE_ETIQUETAS = 10;
/** Más de veinte arreglos en el mismo apunte ya no dicen nada. Los viejos se van. */
export const CAMBIOS_QUE_SE_RECUERDAN = 20;
export const CUADRES_QUE_SE_RECUERDAN = 60;

/**
 * De quién es ese dinero. Hoy solo hay uno, el de la persona. Va en todo desde el primer día para
 * que lo de la familia y lo del negocio no se mezclen nunca con lo suyo cuando lleguen.
 */
export const ESPACIO_PERSONAL = 'personal';
const espacio = z.string().min(1).max(64).catch(ESPACIO_PERSONAL);

const identificador = z.string().min(1).max(64);
const deOtraCosa = identificador.nullable().catch(null);
const moneda = z.enum(MONEDAS);
const cantidad = z.number().int().min(0).max(VALOR_MAXIMO);
const conSigno = z.number().int().min(-VALOR_MAXIMO).max(VALOR_MAXIMO);
const nombre = z.string().min(1).max(LARGO_DEL_NOMBRE);
const nota = z.string().max(LARGO_DE_LA_NOTA).catch('');
/** Una de serie, o la de una propia. */
const categoria = z.string().min(1).max(64);
const mes = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);

// ── Cuándo toca pagar algo ───────────────────────────────────────────────

/** De un pago, de la cuota de una deuda o del aporte a un ahorro. */
export const esquemaCuando = z.object({
  /** El día de la primera vez, o el único. */
  primera: esquemaDia,
  /** `null` si es una sola vez. */
  repeticion: esquemaRepeticion.nullable().catch(null),
  /** Cuántos minutos antes de `hora` se avisa, o `null` si no. */
  aviso: esquemaAntelacion.nullable().catch(null),
  hora: esquemaHora.catch('09:00'),
  /** Las veces que esa vez no hubo que pagar. */
  saltadas: z.array(esquemaDia).max(400).catch([]),
});
export type Cuando = z.infer<typeof esquemaCuando>;

// ── Los ajustes ──────────────────────────────────────────────────────────

export const esquemaCategoriaPropia = z.object({
  id: identificador,
  nombre,
  de: z.enum(['ingreso', 'gasto']),
  /** Ya no se ofrece, y lo que se apuntó en ella la sigue teniendo. */
  retirada: z.boolean().catch(false),
});
export type CategoriaPropia = z.infer<typeof esquemaCategoriaPropia>;

/** Cómo se quiere salir de las deudas. */
export const METODOS_DE_PAGO = ['bola', 'avalancha'] as const;
export type MetodoDePago = (typeof METODOS_DE_PAGO)[number];

export const QUE_SE_QUIERE_PRIMERO = ['registrar', 'presupuesto', 'deudas', 'ahorro'] as const;
export type QueSeQuierePrimero = (typeof QUE_SE_QUIERE_PRIMERO)[number];

export const esquemaAjustes = z.object({
  clase: z.literal('ajustes'),
  moneda: moneda.catch(MONEDA_DE_SERIE),
  /** Las cifras se tapan: para abrirlo delante de alguien. */
  tapadas: z.boolean().catch(false),
  /** Pide identificarse cada vez que se entra. */
  conLlave: z.boolean().catch(false),
  /** El día en que hizo los primeros pasos, o `null` si aún no. */
  empezo: esquemaDia.nullable().catch(null),
  primero: z.enum(QUE_SE_QUIERE_PRIMERO).nullable().catch(null),
  categorias: z.array(esquemaCategoriaPropia).max(60),
  /** Las de serie que no se quieren ver. */
  escondidas: z.array(categoria).max(60).catch([]),
  /** Los temas de mayordomía que ya se han leído. */
  leidos: z.array(z.string().max(64)).max(200).catch([]),
  metodo: z.enum(METODOS_DE_PAGO).nullable().catch(null),
  /** Lo que se puede pagar al mes además de las cuotas. */
  extra: cantidad.catch(0),
});
export type Ajustes = z.infer<typeof esquemaAjustes>;

export const AJUSTES_DE_SERIE: Ajustes = {
  clase: 'ajustes',
  moneda: MONEDA_DE_SERIE,
  tapadas: false,
  conLlave: false,
  empezo: null,
  primero: null,
  categorias: [],
  escondidas: [],
  leidos: [],
  metodo: null,
  extra: 0,
};

// ── Una cuenta ───────────────────────────────────────────────────────────

/** Se miró cuánto había de verdad, y aquí se dejó igual. */
export const esquemaCuadre = z.object({
  dia: esquemaDia,
  /** Lo que decía el banco. */
  saldo: conSigno,
  /** Lo que faltaba o sobraba aquí. */
  diferencia: conSigno,
  cuando: z.string().max(40),
});
export type Cuadre = z.infer<typeof esquemaCuadre>;

export const esquemaCuenta = z.object({
  clase: z.literal('cuenta'),
  espacio,
  nombre,
  tipo: z.enum(TIPOS_DE_CUENTA),
  moneda,
  /** Con cuánto empezó, y desde qué día se lleva. */
  inicial: conSigno,
  desde: esquemaDia,
  cuadres: z.array(esquemaCuadre).max(CUADRES_QUE_SE_RECUERDAN).catch([]),
  /** Ya no se usa. Sus movimientos siguen. */
  cerrada: z.boolean().catch(false),
  nota,
});
export type ContenidoCuenta = z.infer<typeof esquemaCuenta>;

// ── Un movimiento ────────────────────────────────────────────────────────

/** Lo que mueve cuentas. De esto se guarda cómo estaba cuando se cambia. */
const loQueCuenta = {
  tipo: z.enum(TIPOS_DE_MOVIMIENTO),
  /** Con signo solo en un ajuste. */
  valor: conSigno,
  dia: esquemaDia,
  categoria: categoria.nullable().catch(null),
  /** De dónde sale. En un ingreso o un préstamo, a dónde llega. */
  cuenta: identificador.nullable(),
} as const;

export const esquemaCambio = z.object({ cuando: z.string().max(40), ...loQueCuenta });
/** Cómo estaba antes, y cuándo se cambió. */
export type Cambio = z.infer<typeof esquemaCambio>;

export const esquemaMovimiento = z.object({
  clase: z.literal('movimiento'),
  espacio,
  ...loQueCuenta,
  /** La de su cuenta. */
  moneda,
  /** A dónde va lo que se traspasa o se aparta, y de dónde vuelve lo que se retira. */
  cuentaDestino: identificador.nullable(),
  /** Cuánto llegó, si la otra cuenta es de otra moneda. */
  valorDestino: cantidad.nullable(),
  /** La deuda que se paga, la que se pide, o la tarjeta con la que se compró. */
  deudaId: identificador.nullable(),
  /** De un pago, qué parte son intereses y cargos: no baja lo que se debe. */
  interes: cantidad.catch(0),
  /** El ahorro para el que se aparta, del que se retira o con el que se paga. */
  ahorroId: identificador.nullable(),
  /** Si es para dar, a qué. */
  dar: z.enum(DESTINOS_DE_DAR).nullable().catch(null),
  descripcion: z.string().max(LARGO_DE_LA_DESCRIPCION).catch(''),
  nota,
  etiquetas: z.array(z.string().min(1).max(LARGO_DE_ETIQUETA)).max(MAXIMO_DE_ETIQUETAS).catch([]),
  /** Con quién tiene que ver, por su nombre: como en una cita. */
  persona: z.string().max(120).catch(''),
  /** De qué pago fijo es, y de qué vez. */
  origen: z.object({ fijoId: identificador, dia: esquemaDia }).nullable().catch(null),
  cambios: z.array(esquemaCambio).max(CAMBIOS_QUE_SE_RECUERDAN).catch([]),
});
export type ContenidoMovimiento = z.infer<typeof esquemaMovimiento>;

// ── Lo que se paga, o llega, cada cierto tiempo ──────────────────────────

export const esquemaFijo = z.object({
  clase: z.literal('fijo'),
  espacio,
  de: z.enum(['pago', 'ingreso']),
  /** De un ingreso no hace falta: lo dice su categoría. */
  que: z.enum(CLASES_DE_PAGO).catch('otro'),
  nombre,
  /** Lo que suele ser. `null` si nunca se sabe hasta que llega. */
  valor: cantidad.nullable(),
  /** No siempre es lo mismo: al pagarlo se pregunta cuánto ha sido. */
  varia: z.boolean().catch(false),
  moneda,
  categoria: categoria.nullable().catch(null),
  dar: z.enum(DESTINOS_DE_DAR).nullable().catch(null),
  cuenta: deOtraCosa,
  cuando: esquemaCuando,
  enPausa: z.boolean().catch(false),
  persona: z.string().max(120).catch(''),
  nota,
});
export type ContenidoFijo = z.infer<typeof esquemaFijo>;

// ── El presupuesto de un mes ─────────────────────────────────────────────

/** La línea de lo que se aparta. No es un gasto, y por eso no es una categoría. */
export const LINEA_DE_AHORRO = 'ahorro';

const esquemaLinea = z.object({ categoria, valor: cantidad });
export type Linea = z.infer<typeof esquemaLinea>;

export const esquemaPresupuesto = z.object({
  clase: z.literal('presupuesto'),
  espacio,
  mes,
  moneda,
  /** Lo que se espera recibir. `null` si no se ha dicho. */
  ingreso: cantidad.nullable(),
  /** Sigue valiendo los meses siguientes, hasta que se guarde otro. */
  lineas: z.array(esquemaLinea).max(100),
  /** Lo que se movió de una categoría a otra a mitad de mes: solo vale para ese. */
  soloEsteMes: z.array(esquemaLinea).max(100).catch([]),
});
export type ContenidoPresupuesto = z.infer<typeof esquemaPresupuesto>;

// ── Una deuda ────────────────────────────────────────────────────────────

/** Una tasa se dice al año o al mes, y no son lo mismo multiplicado por doce. */
export const TASAS = ['anual', 'mensual'] as const;
export type CadaCuantoLaTasa = (typeof TASAS)[number];
export const TASA_MAXIMA = 1000;

export const esquemaDeuda = z.object({
  clase: z.literal('deuda'),
  espacio,
  tipo: z.enum(CLASES_DE_DEUDA),
  /** A quién se le debe. */
  acreedor: nombre,
  moneda,
  /** Cuánto se pidió. `null` si no se recuerda. */
  valorInicial: cantidad.nullable(),
  /** Cuánto se debía al apuntarla, y qué día. */
  inicial: cantidad,
  desde: esquemaDia,
  /** En tanto por ciento. `null` si no se sabe, y cero si no tiene. */
  tasa: z.number().min(0).max(TASA_MAXIMA).nullable(),
  tasaEs: z.enum(TASAS).catch('anual'),
  /** Lo que hay que pagar cada vez, como mínimo. */
  cuota: cantidad.nullable(),
  /** Cuántas cuotas son en total, y cuántas se habían pagado al apuntarla. */
  cuotas: z.number().int().min(1).max(1200).nullable().catch(null),
  pagadasAntes: z.number().int().min(0).max(1200).catch(0),
  /** Cuándo vence cada cuota. `null` si no tiene día. */
  cuando: esquemaCuando.nullable(),
  /** De qué cuenta se suele pagar. */
  cuenta: deOtraCosa,
  /** El tope de una tarjeta. */
  cupo: cantidad.nullable().catch(null),
  /** Con qué recuerdo del Memorial se celebró haberla acabado. */
  recuerdo: deOtraCosa,
  nota,
});
export type ContenidoDeuda = z.infer<typeof esquemaDeuda>;

// ── Un ahorro ────────────────────────────────────────────────────────────

export const esquemaAhorro = z.object({
  clase: z.literal('ahorro'),
  espacio,
  para: z.enum(PARA_QUE_SE_AHORRA),
  nombre,
  moneda,
  /** Cuánto hace falta. `null` si es ahorrar, sin más. */
  objetivo: cantidad.nullable(),
  /** Para cuándo se quiere. */
  fecha: esquemaDia.nullable(),
  /** Dónde se guarda. `null` si está fuera de las cuentas: una alcancía, un certificado. */
  cuenta: deOtraCosa,
  /** Lo que ya había apartado al empezar. */
  inicial: cantidad,
  desde: esquemaDia,
  /** Lo que se quiere apartar cada vez, y cuándo. */
  aporte: cantidad.nullable(),
  cuando: esquemaCuando.nullable(),
  /** Ya no se sigue: se usó, o se dejó. */
  cerrado: z.boolean().catch(false),
  recuerdo: deOtraCosa,
  nota,
});
export type ContenidoAhorro = z.infer<typeof esquemaAhorro>;

// ── Todo junto ───────────────────────────────────────────────────────────

export const esquemaFinanzas = z.discriminatedUnion('clase', [
  esquemaAjustes,
  esquemaCuenta,
  esquemaMovimiento,
  esquemaFijo,
  esquemaPresupuesto,
  esquemaDeuda,
  esquemaAhorro,
]);
export type ContenidoFinanzas = z.infer<typeof esquemaFinanzas>;

/** Todos los campos que esta versión conoce, de todas las clases. */
export const CAMPOS_DE_FINANZAS = {
  ...esquemaAjustes.shape,
  ...esquemaCuenta.shape,
  ...esquemaMovimiento.shape,
  ...esquemaFijo.shape,
  ...esquemaPresupuesto.shape,
  ...esquemaDeuda.shape,
  ...esquemaAhorro.shape,
} as const;

export type Cuenta = Guardado<ContenidoCuenta>;
export type Movimiento = Guardado<ContenidoMovimiento>;
export type Fijo = Guardado<ContenidoFijo>;
export type Presupuesto = Guardado<ContenidoPresupuesto>;
export type Deuda = Guardado<ContenidoDeuda>;
export type Ahorro = Guardado<ContenidoAhorro>;

/** Lo de la persona, repartido. Es lo que entra en todos los cálculos. */
export interface Finanzas {
  readonly ajustes: Ajustes;
  /** También las cerradas: sus movimientos siguen contando. */
  readonly cuentas: readonly Cuenta[];
  /** Del último al primero. */
  readonly movimientos: readonly Movimiento[];
  readonly fijos: readonly Fijo[];
  /** Del último mes al primero. */
  readonly presupuestos: readonly Presupuesto[];
  readonly deudas: readonly Deuda[];
  readonly ahorros: readonly Ahorro[];
}

export const SIN_FINANZAS: Finanzas = {
  ajustes: AJUSTES_DE_SERIE,
  cuentas: [],
  movimientos: [],
  fijos: [],
  presupuestos: [],
  deudas: [],
  ahorros: [],
};

/** No hay nada apuntado: todavía no se ha usado. */
export const estaVacio = ({
  cuentas,
  movimientos,
  fijos,
  deudas,
  ahorros,
  presupuestos,
}: Finanzas) =>
  [cuentas, movimientos, fijos, deudas, ahorros, presupuestos].every((unos) => unos.length === 0);
