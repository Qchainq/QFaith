// Los movimientos en un archivo que abre cualquier hoja de cálculo.
//
// Sale en claro del teléfono, y lo abre un programa que no es este. Por eso lo escrito se trata
// como lo que es, texto: una descripción que empiece por «=» la ejecutaría la hoja al abrirla.
import { decimalesDe, escribirCifra, type Moneda } from '@shared/i18n/dinero';

import type { Finanzas, Movimiento } from '../models/finanzas';
import { enOrden, type Libro } from './libro';

/** Sin esta marca, Excel lee «Educación» como «EducaciÃ³n». */
const MARCA = '\uFEFF';
const RENGLON = '\r\n';

export interface FormaDelCsv {
  readonly separador: ';' | ',';
  readonly decimal: ',' | '.';
}

/**
 * Donde los decimales llevan coma, las hojas de cálculo separan las columnas con punto y coma. Lo
 * decide la moneda: en México se escribe «1,234.50» aunque también se hable español.
 */
export function formaDelCsv(moneda: Moneda, idioma: string): FormaDelCsv {
  const mil = 1000 * 10 ** decimalesDe(moneda);
  return escribirCifra(mil, moneda, idioma).includes('.')
    ? { separador: ';', decimal: ',' }
    : { separador: ',', decimal: '.' };
}

/** Una cifra que ya se sabe que lo es, para que la hoja pueda sumarla. */
interface Cifra {
  readonly cifra: string;
}
export type Celda = string | Cifra;

/** Lo que una hoja de cálculo podría tomar por una fórmula. También con espacios delante. */
const PARECE_UNA_FORMULA = /^[\t\r\n]|^\s*[=+\-@＝＋－＠]/;

function escribirCelda(celda: Celda, separador: string): string {
  if (typeof celda !== 'string') return celda.cifra;
  const texto = PARECE_UNA_FORMULA.test(celda) ? `'${celda}` : celda;
  return texto.includes(separador) || /["\r\n]|^\s|\s$/.test(texto)
    ? `"${texto.replace(/"/g, '""')}"`
    : texto;
}

export const escribirCsv = (
  filas: readonly (readonly Celda[])[],
  { separador }: Pick<FormaDelCsv, 'separador'>,
): string =>
  MARCA +
  filas
    .map((fila) => fila.map((celda) => escribirCelda(celda, separador)).join(separador) + RENGLON)
    .join('');

/** «45000», «-12,50». Sin separar los miles, que la hoja no lo entendería como número. */
export function cifraPlana(valor: number, moneda: Moneda, { decimal }: FormaDelCsv): Cifra {
  const decimales = decimalesDe(moneda);
  const digitos = String(Math.abs(valor)).padStart(decimales + 1, '0');
  const signo = valor < 0 ? '-' : '';
  return {
    cifra:
      decimales === 0
        ? `${signo}${digitos}`
        : `${signo}${digitos.slice(0, -decimales)}${decimal}${digitos.slice(-decimales)}`,
  };
}

export const COLUMNAS_DEL_CSV = [
  'dia',
  'tipo',
  'categoria',
  'descripcion',
  'valor',
  'moneda',
  /** Lo que cuenta como gasto: al pagar la tarjeta, lo comprado con ella ya se contó. */
  'gasto',
  'cuenta',
  'aCuenta',
  'llego',
  'deuda',
  'intereses',
  'ahorro',
  'destino',
  'persona',
  'etiquetas',
  'nota',
] as const;
export type ColumnaDelCsv = (typeof COLUMNAS_DEL_CSV)[number];

/** Cómo se llama cada cosa en el idioma de la persona. */
export interface NombresDelCsv {
  readonly deColumna: (columna: ColumnaDelCsv) => string;
  readonly deTipo: (tipo: Movimiento['tipo']) => string;
  /** `null` si no tiene. */
  readonly deCategoria: (movimiento: Movimiento) => string | null;
  readonly deCuenta: (id: string | null) => string | null;
  readonly deDeuda: (id: string | null) => string | null;
  readonly deAhorro: (id: string | null) => string | null;
  readonly deDestino: (movimiento: Movimiento) => string | null;
}

/** En qué moneda está lo que llegó: la de la cuenta, la deuda o el ahorro al que fue. */
function monedaDeLlegada(
  { cuentas, deudas, ahorros }: Pick<Finanzas, 'cuentas' | 'deudas' | 'ahorros'>,
  { cuentaDestino, deudaId, ahorroId, moneda }: Movimiento,
): Moneda {
  const suya = (unos: readonly { readonly id: string; readonly moneda: Moneda }[], id: unknown) =>
    unos.find((uno) => uno.id === id)?.moneda;
  return suya(cuentas, cuentaDestino) ?? suya(deudas, deudaId) ?? suya(ahorros, ahorroId) ?? moneda;
}

/** El archivo entero, con su cabecera. Del más antiguo al más nuevo. */
export function csvDeMovimientos(
  movimientos: readonly Movimiento[],
  {
    finanzas,
    libro,
    nombres,
    forma,
  }: {
    readonly finanzas: Pick<Finanzas, 'cuentas' | 'deudas' | 'ahorros'>;
    readonly libro: Pick<Libro, 'gastos'>;
    readonly nombres: NombresDelCsv;
    readonly forma: FormaDelCsv;
  },
): string {
  const filas = [...movimientos].sort(enOrden).map((uno): readonly Celda[] => {
    const { moneda, valorDestino, interes } = uno;
    const gasto = libro.gastos.get(uno.id) ?? 0;
    const cifra = (valor: number, cual: Moneda = moneda): Cifra => cifraPlana(valor, cual, forma);
    const llegada = monedaDeLlegada(finanzas, uno);
    const deCada: Readonly<Record<ColumnaDelCsv, Celda | null>> = {
      dia: uno.dia,
      tipo: nombres.deTipo(uno.tipo),
      categoria: nombres.deCategoria(uno),
      descripcion: uno.descripcion,
      valor: cifra(uno.valor),
      moneda,
      gasto: gasto === 0 ? null : cifra(gasto),
      cuenta: nombres.deCuenta(uno.cuenta),
      aCuenta: nombres.deCuenta(uno.cuentaDestino),
      llego: valorDestino === null ? null : cifra(valorDestino, llegada),
      deuda: nombres.deDeuda(uno.deudaId),
      intereses: interes === 0 ? null : cifra(interes, llegada),
      ahorro: nombres.deAhorro(uno.ahorroId),
      destino: nombres.deDestino(uno),
      persona: uno.persona,
      etiquetas: uno.etiquetas.join(' · '),
      nota: uno.nota,
    };
    return COLUMNAS_DEL_CSV.map((columna) => deCada[columna] ?? '');
  });
  return escribirCsv([COLUMNAS_DEL_CSV.map(nombres.deColumna), ...filas], forma);
}
