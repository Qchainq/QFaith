// Las palabras de las finanzas: qué clases de cosas hay y cómo se llama cada una.
//
// Están aquí y no en su módulo porque las usan también la papelera, los cambios por decidir y el
// buscador, que tienen que decir «Gasto · Alimentación» sin conocer el módulo.

/** Qué es cada fila. Va dentro de lo cifrado (migración 0048). */
export const CLASES_DE_FINANZAS = [
  'ajustes',
  'cuenta',
  'movimiento',
  'fijo',
  'presupuesto',
  'deuda',
  'ahorro',
] as const;
export type ClaseDeFinanzas = (typeof CLASES_DE_FINANZAS)[number];

export const TIPOS_DE_MOVIMIENTO = [
  'ingreso',
  'gasto',
  /** De una cuenta propia a otra. Ni entra ni sale nada. */
  'traspaso',
  /** Se aparta para un ahorro, y se vuelve a tomar de él. */
  'aporte',
  'retiro',
  /** Se paga a una deuda. */
  'pago',
  /** El dinero que llega al pedirla. No es un ingreso: hay que devolverlo. */
  'prestamo',
  /** La diferencia con lo que dice el banco. Su valor lleva signo. */
  'ajuste',
] as const;
export type TipoDeMovimiento = (typeof TIPOS_DE_MOVIMIENTO)[number];

export const CATEGORIAS_DE_INGRESO = [
  'salario',
  'negocio',
  'comisiones',
  'ventas',
  'honorarios',
  'arriendos',
  'otrosIngresos',
] as const;

export const CATEGORIAS_DE_GASTO = [
  'alimentacion',
  'vivienda',
  'transporte',
  'servicios',
  'educacion',
  'salud',
  'familia',
  'iglesia',
  'generosidad',
  'entretenimiento',
  'compras',
  'impuestos',
  /** Las cuotas y los intereses. */
  'deudas',
  'otros',
] as const;

export type CategoriaDeSerie =
  (typeof CATEGORIAS_DE_INGRESO)[number] | (typeof CATEGORIAS_DE_GASTO)[number];

const LAS_DE_SERIE: ReadonlySet<string> = new Set([
  ...CATEGORIAS_DE_INGRESO,
  ...CATEGORIAS_DE_GASTO,
]);
export const esCategoriaDeSerie = (categoria: string): categoria is CategoriaDeSerie =>
  LAS_DE_SERIE.has(categoria);

/** A qué se da. Lo elige quien da, y no lo ve nadie más. */
export const DESTINOS_DE_DAR = [
  'diezmo',
  'ofrenda',
  'necesidad',
  'donacion',
  'misiones',
  'ministerio',
  'ayudaFamiliar',
] as const;
export type DestinoDeDar = (typeof DESTINOS_DE_DAR)[number];

export const TIPOS_DE_CUENTA = ['efectivo', 'banco', 'ahorros', 'billetera', 'otra'] as const;
export type TipoDeCuenta = (typeof TIPOS_DE_CUENTA)[number];

/** Lo que hay que pagar cada cierto tiempo. */
export const CLASES_DE_PAGO = [
  'arriendo',
  'servicios',
  'internet',
  'telefonia',
  'credito',
  'tarjeta',
  'seguro',
  'matricula',
  'impuestos',
  'suscripcion',
  'otro',
] as const;
export type ClaseDePago = (typeof CLASES_DE_PAGO)[number];

export const CLASES_DE_DEUDA = ['prestamo', 'tarjeta', 'persona', 'otra'] as const;
export type ClaseDeDeuda = (typeof CLASES_DE_DEUDA)[number];

export const PARA_QUE_SE_AHORRA = [
  'emergencia',
  'vivienda',
  'vehiculo',
  'estudios',
  'viaje',
  'emprender',
  'hijos',
  'jubilacion',
  'otro',
] as const;
export type ParaQueSeAhorra = (typeof PARA_QUE_SE_AHORRA)[number];
