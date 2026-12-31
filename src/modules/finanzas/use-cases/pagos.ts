// Lo que toca pagar, apartar o recibir, y si ya se hizo.
//
// Hay tres cosas que vuelven cada cierto tiempo y son la misma: un pago fijo, la cuota de una deuda
// y lo que se aparta para un ahorro. Las dos últimas no se guardan otra vez: salen de la deuda y
// del ahorro, y así no pueden decir otra cosa.
//
// **Nada se apunta solo.** Que llegara el día no quiere decir que se pagara. Una vez está pagada
// cuando hay un movimiento que lo dice.
import { moverDia } from '@shared/i18n/calendario';
import type { Moneda } from '@shared/i18n/dinero';
import type { ClaseDePago, DestinoDeDar } from '@shared/services/contenido/finanzas';
import {
  diasEnQueCae,
  diasEntre,
  proximasVeces,
  type Serie,
} from '@modules/agenda/models/repeticion';

import {
  ESPACIO_PERSONAL,
  type Ahorro,
  type ContenidoMovimiento,
  type Cuando,
  type Deuda,
  type Fijo,
  type Finanzas,
  type Movimiento,
} from '../models/finanzas';
import { tasaPorVez } from './interes';
import type { Libro } from './libro';

/** De dónde sale: un pago o ingreso fijo, la cuota de una deuda, o lo que se aparta. */
export type DeQueEs = 'pago' | 'ingreso' | 'cuota' | 'aporte';

export interface Compromiso {
  /** El del pago fijo, el de la deuda o el del ahorro. */
  readonly id: string;
  readonly de: DeQueEs;
  readonly nombre: string;
  readonly que: ClaseDePago | null;
  /** `null` si no se sabe hasta que llega. */
  readonly valor: number | null;
  readonly varia: boolean;
  readonly moneda: Moneda;
  readonly categoria: string | null;
  readonly dar: DestinoDeDar | null;
  readonly cuenta: string | null;
  readonly persona: string;
  readonly cuando: Cuando;
  /** Cuántas veces son en total, o `null` si no se acaba. */
  readonly veces: number | null;
}

const serieDe = ({ primera, repeticion, saltadas }: Cuando): Serie => ({
  fecha: primera,
  repeticion,
  saltadas,
});

const delFijo = (fijo: Fijo): Compromiso => ({
  id: fijo.id,
  de: fijo.de,
  nombre: fijo.nombre,
  que: fijo.de === 'pago' ? fijo.que : null,
  valor: fijo.valor,
  varia: fijo.varia || fijo.valor === null,
  moneda: fijo.moneda,
  categoria: fijo.categoria,
  dar: fijo.dar,
  cuenta: fijo.cuenta,
  persona: fijo.persona,
  cuando: fijo.cuando,
  veces: null,
});

/** La próxima cuota: la última puede ser menos. */
function cuotaDe(deuda: Deuda, porPagar: number): number | null {
  if (deuda.cuota === null) return null;
  const conIntereses = porPagar + Math.round(porPagar * tasaPorVez(deuda));
  return Math.min(deuda.cuota, conIntereses);
}

const deLaDeuda = (deuda: Deuda, cuando: Cuando, porPagar: number): Compromiso => ({
  id: deuda.id,
  de: 'cuota',
  nombre: deuda.acreedor,
  que: deuda.tipo === 'tarjeta' ? 'tarjeta' : 'credito',
  valor: cuotaDe(deuda, porPagar),
  varia: deuda.tipo === 'tarjeta' || deuda.cuota === null,
  moneda: deuda.moneda,
  categoria: 'deudas',
  dar: null,
  cuenta: deuda.cuenta,
  persona: '',
  cuando,
  veces: deuda.cuotas === null ? null : Math.max(0, deuda.cuotas - deuda.pagadasAntes),
});

const delAhorro = (ahorro: Ahorro, cuando: Cuando): Compromiso => ({
  id: ahorro.id,
  de: 'aporte',
  nombre: ahorro.nombre,
  que: null,
  valor: ahorro.aporte,
  varia: ahorro.aporte === null,
  moneda: ahorro.moneda,
  categoria: null,
  dar: null,
  cuenta: ahorro.cuenta,
  persona: '',
  cuando,
  veces: null,
});

/** Todo lo que sigue en pie. Una deuda saldada o un ahorro cumplido ya no piden nada. */
export function compromisosDe(
  { fijos, deudas, ahorros }: Pick<Finanzas, 'fijos' | 'deudas' | 'ahorros'>,
  libro: Pick<Libro, 'deudas' | 'ahorros'>,
): readonly Compromiso[] {
  return [
    ...fijos.filter(({ enPausa }) => !enPausa).map(delFijo),
    ...deudas.flatMap((deuda) => {
      const porPagar = libro.deudas.get(deuda.id) ?? 0;
      return deuda.cuando === null || porPagar <= 0
        ? []
        : [deLaDeuda(deuda, deuda.cuando, porPagar)];
    }),
    ...ahorros.flatMap((ahorro) => {
      const { cuando, cerrado, objetivo, id } = ahorro;
      const cumplido = objetivo !== null && (libro.ahorros.get(id) ?? 0) >= objetivo;
      return cuando === null || cerrado || cumplido ? [] : [delAhorro(ahorro, cuando)];
    }),
  ];
}

export type EstadoDeUnaVez = 'pagada' | 'saltada' | 'vencida' | 'pendiente';

/** Una vez de algo: el arriendo de marzo. */
export interface Vez {
  readonly compromiso: Compromiso;
  readonly dia: string;
  readonly estado: EstadoDeUnaVez;
  /** Con el que se pagó. */
  readonly movimiento: Movimiento | null;
  /** Lo pagado o, si no, lo que se calcula. `null` si no se sabe. */
  readonly valor: number | null;
}

export const claveDeVez = (fijoId: string, dia: string): string => `${fijoId}/${dia}`;

/** Los movimientos que salen de un compromiso, por su vez. */
export const pagosHechos = (movimientos: readonly Movimiento[]): ReadonlyMap<string, Movimiento> =>
  new Map(
    movimientos.flatMap((uno) =>
      uno.origen === null ? [] : [[claveDeVez(uno.origen.fijoId, uno.origen.dia), uno] as const],
    ),
  );

/** Las veces entre dos días, los dos incluidos. También las pagadas y las saltadas. */
export function vecesDe(
  compromiso: Compromiso,
  hechos: ReadonlyMap<string, Movimiento>,
  { desde, hasta, hoy }: { readonly desde: string; readonly hasta: string; readonly hoy: string },
): readonly Vez[] {
  const { id, cuando, valor, veces } = compromiso;
  // La regla sin sus excepciones: una vez que se saltó también se enseña, dicha.
  const serie = serieDe({ ...cuando, saltadas: [] });
  const saltadas = new Set(cuando.saltadas);
  const cuales =
    veces === null || cuando.repeticion === null
      ? diasEnQueCae(serie, desde, hasta)
      : proximasVeces(serie, cuando.primera, veces).filter((dia) => dia >= desde && dia <= hasta);
  return cuales.map((dia): Vez => {
    const movimiento = hechos.get(claveDeVez(id, dia)) ?? null;
    const estado: EstadoDeUnaVez =
      movimiento !== null
        ? 'pagada'
        : saltadas.has(dia)
          ? 'saltada'
          : dia < hoy
            ? 'vencida'
            : 'pendiente';
    return { compromiso, dia, estado, movimiento, valor: movimiento?.valor ?? valor };
  });
}

/** Más atrás no se busca lo que quedó sin pagar: quien vuelve al cabo de años empieza de nuevo. */
const HASTA_DONDE_SE_MIRA = 366;
export const DIAS_POR_DELANTE = 30;

const porDia = (una: Vez, otra: Vez): number =>
  una.dia.localeCompare(otra.dia) ||
  una.compromiso.nombre.localeCompare(otra.compromiso.nombre) ||
  una.compromiso.id.localeCompare(otra.compromiso.id);

/** Lo de todos, entre dos días. */
export function vecesEntre(
  finanzas: Finanzas,
  libro: Libro,
  dias: { readonly desde: string; readonly hasta: string; readonly hoy: string },
): readonly Vez[] {
  const hechos = pagosHechos(finanzas.movimientos);
  return compromisosDe(finanzas, libro)
    .flatMap((uno) => vecesDe(uno, hechos, dias))
    .sort(porDia);
}

export interface PorPagar {
  /** Pasó el día y no consta que se pagara. Del más antiguo al más reciente. */
  readonly vencidas: readonly Vez[];
  /** De hoy en adelante. */
  readonly pendientes: readonly Vez[];
  /** De lo que hay que pagar en su moneda, lo que suma. Sin lo que no se sabe cuánto es. */
  readonly suma: number;
  readonly sinValor: number;
}

/** Lo que hay que pagar o apartar en los próximos días. Lo que entra, no: eso no se paga. */
export function porPagar(
  finanzas: Finanzas,
  libro: Libro,
  hoy: string,
  dias = DIAS_POR_DELANTE,
): PorPagar {
  const todas = vecesEntre(finanzas, libro, {
    desde: moverDia(hoy, -HASTA_DONDE_SE_MIRA),
    hasta: moverDia(hoy, dias),
    hoy,
  }).filter(({ compromiso }) => compromiso.de !== 'ingreso');
  const vencidas = todas.filter(({ estado }) => estado === 'vencida');
  const pendientes = todas.filter(({ estado }) => estado === 'pendiente');
  const suyas = [...vencidas, ...pendientes].filter(
    ({ compromiso }) => compromiso.moneda === finanzas.ajustes.moneda,
  );
  return {
    vencidas,
    pendientes,
    suma: suyas.reduce((total, { valor }) => total + (valor ?? 0), 0),
    sinValor: suyas.filter(({ valor }) => valor === null).length,
  };
}

/** Las veces que quedaron atrás, para darlas por pasadas de una vez y seguir desde hoy. */
export const saltadasHastaHoy = (cuando: Cuando, vencidas: readonly string[]): Cuando => ({
  ...cuando,
  saltadas: [...new Set([...cuando.saltadas, ...vencidas])].sort().slice(-400),
});

export interface ComoSePago {
  readonly valor: number;
  readonly dia: string;
  readonly cuenta: string | null;
  /** De una cuota, lo que son intereses. */
  readonly interes?: number;
  readonly nota?: string;
  /** Solo si la cuenta es de otra moneda: cuánto llegó, en la del compromiso. */
  readonly valorDestino?: number | null;
  readonly moneda?: Moneda;
}

/** El movimiento que dice que esa vez se pagó. */
export function movimientoDeUnaVez(
  { compromiso, dia }: Pick<Vez, 'compromiso' | 'dia'>,
  { valor, dia: pagadoEl, cuenta, interes = 0, nota = '', valorDestino = null, moneda }: ComoSePago,
  ahorros: readonly Ahorro[],
): ContenidoMovimiento {
  const { id, de, nombre, categoria, dar, persona } = compromiso;
  const esAporte = de === 'aporte';
  return {
    clase: 'movimiento',
    espacio: ESPACIO_PERSONAL,
    tipo: ({ pago: 'gasto', ingreso: 'ingreso', cuota: 'pago', aporte: 'aporte' } as const)[de],
    valor,
    dia: pagadoEl,
    categoria: de === 'pago' ? (categoria ?? 'otros') : de === 'ingreso' ? categoria : null,
    cuenta,
    moneda: moneda ?? compromiso.moneda,
    cuentaDestino: esAporte ? (ahorros.find((uno) => uno.id === id)?.cuenta ?? null) : null,
    valorDestino,
    deudaId: de === 'cuota' ? id : null,
    interes: de === 'cuota' ? Math.min(interes, valorDestino ?? valor) : 0,
    ahorroId: esAporte ? id : null,
    dar: de === 'pago' && categoria === 'generosidad' ? dar : null,
    descripcion: nombre,
    nota,
    etiquetas: [],
    persona,
    origen: { fijoId: id, dia },
    cambios: [],
  };
}

/** Cuántos días antes o después de su día se paga algo normalmente. */
const CERCA_DE_SU_DIA = 10;

/**
 * Si lo que se está apuntando parece un pago que estaba pendiente. Se pregunta, no se da por hecho:
 * si no se une, el arriendo saldría pagado y a la vez por pagar.
 */
export function vezQueSeParece(
  {
    tipo,
    valor,
    categoria,
    dia,
    deudaId,
    ahorroId,
  }: Pick<Movimiento, 'tipo' | 'valor' | 'categoria' | 'dia' | 'deudaId' | 'ahorroId'>,
  sinPagar: readonly Vez[],
): Vez | null {
  const candidatas = sinPagar.filter((vez) => {
    const { de, id, varia } = vez.compromiso;
    if (vez.estado !== 'vencida' && vez.estado !== 'pendiente') return false;
    if (Math.abs(diasEntre(vez.dia, dia)) > CERCA_DE_SU_DIA) return false;
    if (de === 'cuota') return tipo === 'pago' && deudaId === id;
    if (de === 'aporte') return tipo === 'aporte' && ahorroId === id;
    if ((de === 'pago' ? 'gasto' : 'ingreso') !== tipo) return false;
    if (vez.compromiso.categoria !== categoria || vez.valor === null) return false;
    // Si suele cambiar, vale con que se acerque.
    return Math.abs(vez.valor - valor) <= vez.valor * (varia ? 0.3 : 0.01);
  });
  const distancia = (vez: Vez): number => Math.abs(diasEntre(vez.dia, dia));
  return [...candidatas].sort((una, otra) => distancia(una) - distancia(otra))[0] ?? null;
}
