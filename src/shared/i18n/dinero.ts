// Cómo se escribe y cómo se lee el dinero.
//
// Las cantidades son enteros en la parte más pequeña que se usa de cada moneda: con decimales,
// sumar cien compras acaba dando un céntimo que nadie gastó. Del peso colombiano no se usan los
// centavos, así que su parte más pequeña es el peso.
//
// Se escribe aquí y no con `Intl`: cada teléfono trae el suyo, y donde uno pone «$ 45.000» otro
// pone «COP 45,000.00». Quien lleva sus cuentas en dos teléfonos tiene que ver lo mismo.

interface Escritura {
  readonly simbolo: string;
  readonly decimales: 0 | 2;
  /** Lo que en español separa los miles donde se usa esa moneda. En inglés, siempre la coma. */
  readonly miles: '.' | ',';
}

/** La primera es la que se propone. El resto, por orden de cuánta gente la usa en español. */
const MONEDAS_QUE_HAY = {
  COP: { simbolo: '$', decimales: 0, miles: '.' },
  MXN: { simbolo: '$', decimales: 2, miles: ',' },
  USD: { simbolo: '$', decimales: 2, miles: ',' },
  EUR: { simbolo: '€', decimales: 2, miles: '.' },
  ARS: { simbolo: '$', decimales: 2, miles: '.' },
  PEN: { simbolo: 'S/', decimales: 2, miles: ',' },
  VES: { simbolo: 'Bs', decimales: 2, miles: '.' },
  CLP: { simbolo: '$', decimales: 0, miles: '.' },
  GTQ: { simbolo: 'Q', decimales: 2, miles: ',' },
  BOB: { simbolo: 'Bs', decimales: 2, miles: '.' },
  CUP: { simbolo: '$', decimales: 2, miles: ',' },
  DOP: { simbolo: 'RD$', decimales: 2, miles: ',' },
  HNL: { simbolo: 'L', decimales: 2, miles: ',' },
  PYG: { simbolo: '₲', decimales: 0, miles: '.' },
  NIO: { simbolo: 'C$', decimales: 2, miles: ',' },
  CRC: { simbolo: '₡', decimales: 0, miles: '.' },
  PAB: { simbolo: 'B/.', decimales: 2, miles: ',' },
  UYU: { simbolo: '$', decimales: 2, miles: '.' },
  BRL: { simbolo: 'R$', decimales: 2, miles: '.' },
  CAD: { simbolo: '$', decimales: 2, miles: ',' },
  GBP: { simbolo: '£', decimales: 2, miles: ',' },
} as const satisfies Readonly<Record<string, Escritura>>;

export type Moneda = keyof typeof MONEDAS_QUE_HAY;
export const MONEDAS = Object.keys(MONEDAS_QUE_HAY) as [Moneda, ...Moneda[]];
export const MONEDA_DE_SERIE: Moneda = 'COP';

export const esMoneda = (codigo: unknown): codigo is Moneda =>
  typeof codigo === 'string' && Object.hasOwn(MONEDAS_QUE_HAY, codigo);

/** Diez billones de pesos. Más es un dedo que se quedó pegado. */
export const VALOR_MAXIMO = 10_000_000_000_000;

const MENOS = '−';
/** Que el signo y la cifra no se separen al cambiar de línea. */
const JUNTO = '\u00a0';

const escrituraDe = (moneda: Moneda): Escritura => MONEDAS_QUE_HAY[moneda];
export const decimalesDe = (moneda: Moneda): number => escrituraDe(moneda).decimales;
export const simboloDe = (moneda: Moneda): string => escrituraDe(moneda).simbolo;

function separadores(moneda: Moneda, idioma: string): { miles: string; decimal: string } {
  const miles = idioma.startsWith('en') ? ',' : escrituraDe(moneda).miles;
  return { miles, decimal: miles === ',' ? '.' : ',' };
}

const enMiles = (enteros: string, separador: string): string =>
  enteros.replace(/\B(?=(\d{3})+$)/g, separador);

/** «45.000», «1,234.50». Sin signo ni símbolo. Los céntimos, solo si los hay. */
export function escribirCifra(valor: number, moneda: Moneda, idioma: string): string {
  const { decimales } = escrituraDe(moneda);
  const { miles, decimal } = separadores(moneda, idioma);
  const digitos = String(Math.abs(Math.round(valor))).padStart(decimales + 1, '0');
  const enteros = decimales === 0 ? digitos : digitos.slice(0, -decimales);
  const centimos = decimales === 0 ? '' : digitos.slice(-decimales);
  return `${enMiles(enteros, miles)}${/[1-9]/.test(centimos) ? `${decimal}${centimos}` : ''}`;
}

export interface ComoSeEscribe {
  /** También el «+» de lo que entra. */
  readonly conSigno?: boolean;
  /** «$45.000 COP»: cuando hay más de una moneda a la vista, el símbolo no basta. */
  readonly conCodigo?: boolean;
}

/** «$45.000», «−$45.000», «S/ 1,234.50». */
export function escribirDinero(
  valor: number,
  moneda: Moneda,
  idioma: string,
  { conSigno = false, conCodigo = false }: ComoSeEscribe = {},
): string {
  const { simbolo } = escrituraDe(moneda);
  const signo = valor < 0 ? MENOS : conSigno && valor > 0 ? '+' : '';
  // «Bs45» no se lee: lo que acaba en letra, o en una barra, va separado.
  const hueco = /[A-Za-z/.]$/.test(simbolo) ? JUNTO : '';
  const codigo = conCodigo ? `${JUNTO}${moneda}` : '';
  return `${signo}${simbolo}${hueco}${escribirCifra(valor, moneda, idioma)}${codigo}`;
}

/** Para ver de un vistazo por dónde va algo en un dibujo: «1,2 M», «850 mil». */
export function escribirEnCorto(valor: number, moneda: Moneda, idioma: string): string {
  const enteros = Math.abs(valor) / 10 ** escrituraDe(moneda).decimales;
  const { decimal } = separadores(moneda, idioma);
  const conUno = (cuanto: number): string =>
    (cuanto >= 100 ? String(Math.round(cuanto)) : cuanto.toFixed(1).replace(/\.0$/, '')).replace(
      '.',
      decimal,
    );
  const signo = valor < 0 ? MENOS : '';
  if (enteros >= 999_500) return `${signo}${conUno(enteros / 1_000_000)}${JUNTO}M`;
  if (enteros >= 1000) {
    const mil = idioma.startsWith('en') ? 'k' : 'mil';
    return `${signo}${conUno(enteros / 1000)}${JUNTO}${mil}`;
  }
  return `${signo}${Math.round(enteros)}`;
}

interface Partes {
  readonly enteros: string;
  /** `null` si no se ha llegado a ellos. */
  readonly centimos: string | null;
}

const soloDigitos = (texto: string): string => texto.replace(/\D/g, '');

const aValor = ({ enteros, centimos }: Partes, decimales: number): number | null => {
  if (enteros === '' && (centimos ?? '') === '') return null;
  const valor = Number(`${enteros || '0'}${(centimos ?? '').padEnd(decimales, '0')}`);
  return Number.isSafeInteger(valor) && valor <= VALOR_MAXIMO ? valor : null;
};

/** Lo que hay en un campo: los separadores son los que ha puesto él. */
function partirCampo(escrito: string, moneda: Moneda, idioma: string): Partes {
  const { decimales } = escrituraDe(moneda);
  const { miles, decimal } = separadores(moneda, idioma);
  if (decimales === 0) return { enteros: soloDigitos(escrito), centimos: null };
  // El teclado trae el punto o la coma, y no siempre el de la moneda. El campo nunca acaba en el
  // de los miles: si está al final, se acaba de tocar, y quien lo toca va a poner los céntimos.
  const dicho = escrito.endsWith(miles) ? `${escrito.slice(0, -1)}${decimal}` : escrito;
  const corte = dicho.indexOf(decimal);
  if (corte === -1) return { enteros: soloDigitos(dicho), centimos: null };
  return {
    enteros: soloDigitos(dicho.slice(0, corte)),
    centimos: soloDigitos(dicho.slice(corte)).slice(0, decimales),
  };
}

/**
 * Lo que se ha escrito en el campo, ya con sus separadores. Se vuelve a poner en cada tecla: es
 * así como se nota un cero de más.
 */
export function cifraAlEscribir(escrito: string, moneda: Moneda, idioma: string): string {
  const { miles, decimal } = separadores(moneda, idioma);
  const { enteros, centimos } = partirCampo(escrito, moneda, idioma);
  const sinCeros = enteros.replace(/^0+(?=\d)/, '');
  const escritos = sinCeros === '' && centimos !== null ? '0' : enMiles(sinCeros, miles);
  return centimos === null ? escritos : `${escritos}${decimal}${centimos}`;
}

/** Cuánto hay en el campo, o `null` si no hay nada. */
export const leerCifra = (escrito: string, moneda: Moneda, idioma: string): number | null =>
  aValor(partirCampo(escrito, moneda, idioma), decimalesDe(moneda));

/**
 * Cuánto es una cifra que viene de fuera: de una frase, de lo que se pega del banco. No se sabe
 * qué separador es cuál, y se deduce: detrás de los miles van siempre tres cifras.
 */
export function leerCifraSuelta(escrita: string, moneda: Moneda): number | null {
  const decimales = decimalesDe(moneda);
  const limpia = escrita.replace(/[^\d.,]/g, '').replace(/[.,]+$/, '');
  if (!/\d/.test(limpia)) return null;
  const ultimo = Math.max(limpia.lastIndexOf('.'), limpia.lastIndexOf(','));
  const detras = ultimo === -1 ? '' : limpia.slice(ultimo + 1);
  const separador = limpia[ultimo] ?? '';
  // «1.5» y «45.000,00»: uno o dos, o el último de dos distintos.
  const sonCentimos = ultimo !== -1 && detras.length !== 3 && limpia.indexOf(separador) === ultimo;
  if (!sonCentimos) return aValor({ enteros: soloDigitos(limpia), centimos: null }, decimales);
  const entero = aValor(
    { enteros: soloDigitos(limpia.slice(0, ultimo)), centimos: null },
    decimales,
  );
  if (decimales === 0) return entero;
  return aValor(
    { enteros: soloDigitos(limpia.slice(0, ultimo)), centimos: detras.slice(0, decimales) },
    decimales,
  );
}
