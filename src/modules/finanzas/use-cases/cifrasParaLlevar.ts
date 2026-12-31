// Las cifras de la copia que alguien se lleva.
//
// Dentro van en la parte más pequeña de cada moneda, y así «1250» son doce dólares y medio. Quien
// abra ese archivo dentro de cinco años no tiene por qué saberlo.
import { decimalesDe, esMoneda, type Moneda } from '@shared/i18n/dinero';

const CON_DINERO: ReadonlySet<string> = new Set([
  'valor',
  'saldo',
  'diferencia',
  'inicial',
  'valorInicial',
  'cuota',
  'cupo',
  'objetivo',
  'aporte',
  'ingreso',
  'extra',
]);

/** Lo que se dice en la moneda de la cuenta, la deuda o el ahorro a donde fue. */
const DE_LA_LLEGADA: ReadonlySet<string> = new Set(['valorDestino', 'interes']);

type Objeto = Readonly<Record<string, unknown>>;
const esObjeto = (uno: unknown): uno is Objeto => typeof uno === 'object' && uno !== null;

const enEnteros = (valor: number, moneda: Moneda): number => valor / 10 ** decimalesDe(moneda);

function convertir(uno: unknown, moneda: Moneda, deLlegada: Moneda): unknown {
  if (Array.isArray(uno)) return uno.map((cada) => convertir(cada, moneda, deLlegada));
  if (!esObjeto(uno)) return uno;
  return Object.fromEntries(
    Object.entries(uno).map(([campo, valor]) => {
      if (typeof valor !== 'number') return [campo, convertir(valor, moneda, deLlegada)];
      if (DE_LA_LLEGADA.has(campo)) return [campo, enEnteros(valor, deLlegada)];
      return [campo, CON_DINERO.has(campo) ? enEnteros(valor, moneda) : valor];
    }),
  );
}

/** Todo lo de finanzas junto: lo que llega a otro sitio va en la moneda de ese, y hay que verlo. */
export function cifrasParaLlevar<R extends { readonly id: string; readonly contenido: unknown }>(
  registros: readonly R[],
): R[] {
  const monedas = new Map<unknown, Moneda>();
  for (const { id, contenido } of registros)
    if (esObjeto(contenido) && esMoneda(contenido.moneda)) monedas.set(id, contenido.moneda);
  return registros.map((registro) => {
    const { contenido } = registro;
    if (!esObjeto(contenido) || !esMoneda(contenido.moneda)) return registro;
    const { moneda, cuentaDestino, deudaId, ahorroId } = contenido;
    const deLlegada =
      [cuentaDestino, deudaId, ahorroId].map((id) => monedas.get(id)).find((una) => una) ?? moneda;
    return { ...registro, contenido: convertir(contenido, moneda, deLlegada) };
  });
}
