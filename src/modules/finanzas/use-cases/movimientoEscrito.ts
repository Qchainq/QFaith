// De lo escrito en el formulario a lo que se guarda: qué falta, qué se queda y, si se repite, el
// pago fijo del que es una vez.
import {
  LARGO_DE_ETIQUETA,
  LARGO_DE_LA_DESCRIPCION,
  LARGO_DE_LA_NOTA,
  LARGO_DEL_NOMBRE,
  MAXIMO_DE_ETIQUETAS,
  type ContenidoFijo,
  type ContenidoMovimiento,
  type Cuando,
  type Movimiento,
} from '../models/finanzas';
import { movimientoEnBlanco } from './apuntar';
import {
  enPartes,
  monedaDe,
  monedaDelOtroLado,
  uno,
  type FormularioMovimiento,
  type LoSuyo,
} from './formularioMovimiento';
import { enElAhorro, type Libro } from './libro';

const LARGO_DE_LA_PERSONA = 120;

// ── Lo que falta ─────────────────────────────────────────────────────────

export type LoQueFalta =
  | 'valor'
  | 'elegirDeuda'
  | 'elegirAhorro'
  | 'masDeLoApartado'
  | 'dosCuentas'
  | 'cuantoLlego'
  | 'interesDeMas'
  | 'aunNoHaSido';

export interface DondeSeGuarda {
  readonly libro: Libro;
  readonly hoy: string;
  /** El que se está cambiando. */
  readonly habia?: Movimiento | undefined;
}

/** Lo que hay apartado, sin contar lo que ya se sacó con el movimiento que se está cambiando. */
function apartadoAntes(ahorroId: string, libro: Libro, habia: Movimiento | undefined): number {
  const suyo = habia !== undefined && habia.ahorroId === ahorroId ? enElAhorro(habia) : 0;
  return (libro.ahorros.get(ahorroId) ?? 0) - suyo;
}

/** `null` si se puede guardar. */
export function loQueFalta(
  valores: FormularioMovimiento,
  suyo: LoSuyo,
  { libro, hoy, habia }: DondeSeGuarda,
): LoQueFalta | null {
  const { tipo, valor, valorDestino, dia, cuenta, cuentaDestino, interes } = valores;
  if (valor === null || valor === 0) return 'valor';
  if ((tipo === 'pago' || tipo === 'prestamo') && uno(suyo.deudas, valores.deudaId) === undefined) {
    return 'elegirDeuda';
  }
  if (
    (tipo === 'aporte' || tipo === 'retiro') &&
    uno(suyo.ahorros, valores.ahorroId) === undefined
  ) {
    return 'elegirAhorro';
  }
  if (tipo === 'traspaso') {
    const dos = cuenta !== null && cuentaDestino !== null && cuenta !== cuentaDestino;
    if (!dos) return 'dosCuentas';
  }
  const conOtra = monedaDelOtroLado(valores, suyo) !== null;
  if (conOtra && (valorDestino === null || valorDestino === 0)) return 'cuantoLlego';
  const pagado = conOtra ? (valorDestino ?? 0) : valor;
  if (tipo === 'pago' && interes !== null && interes > pagado) return 'interesDeMas';
  const { ahorroId } = valores;
  const saca = (tipo === 'retiro' || tipo === 'gasto') && uno(suyo.ahorros, ahorroId) !== undefined;
  if (saca && ahorroId !== null && pagado > apartadoAntes(ahorroId, libro, habia)) {
    return 'masDeLoApartado';
  }
  if (dia > hoy) return 'aunNoHaSido';
  return null;
}

// ── Lo que se guarda ─────────────────────────────────────────────────────

const enUna = (linea: string): string[] => {
  const vistas = new Set<string>();
  return enPartes(linea)
    .map((una) => una.slice(0, LARGO_DE_ETIQUETA).trim())
    .filter((una) => {
      const clave = una.toLowerCase();
      if (una === '' || vistas.has(clave)) return false;
      vistas.add(clave);
      return true;
    })
    .slice(0, MAXIMO_DE_ETIQUETAS);
};

/** Solo lo que ese tipo tiene. `loQueFalta` ya ha dicho que está completo. */
export function contenidoDe(
  valores: FormularioMovimiento,
  suyo: LoSuyo,
  interes: number,
): ContenidoMovimiento {
  const { tipo, dia, cuenta, categoria, cuentaDestino, deudaId, ahorroId, dar } = valores;
  const conOtra = monedaDelOtroLado(valores, suyo) !== null;
  const deSuAhorro = uno(suyo.ahorros, ahorroId)?.cuenta ?? null;
  const esGasto = tipo === 'gasto';
  const deUnAhorro = tipo === 'aporte' || tipo === 'retiro';
  const deUnaDeuda = tipo === 'pago' || tipo === 'prestamo';
  return movimientoEnBlanco(monedaDe(valores, suyo), dia, {
    tipo,
    valor: valores.valor ?? 0,
    categoria: esGasto || tipo === 'ingreso' ? categoria : null,
    cuenta,
    cuentaDestino: tipo === 'traspaso' ? cuentaDestino : deUnAhorro ? deSuAhorro : null,
    valorDestino: conOtra ? valores.valorDestino : null,
    deudaId: deUnaDeuda || esGasto || tipo === 'ajuste' ? deudaId : null,
    interes: tipo === 'pago' ? interes : 0,
    ahorroId: deUnAhorro || esGasto ? ahorroId : null,
    dar: esGasto && categoria === 'generosidad' ? dar : null,
    descripcion: valores.descripcion.trim().slice(0, LARGO_DE_LA_DESCRIPCION),
    nota: valores.nota.trim().slice(0, LARGO_DE_LA_NOTA),
    etiquetas: enUna(valores.etiquetas),
    persona: enPartes(valores.persona).join(', ').slice(0, LARGO_DE_LA_PERSONA),
  });
}

/** Lo que tiene un formulario nuevo que dolería perder. `null` si solo se ha mirado. */
export function loEscrito(valores: FormularioMovimiento, partida: FormularioMovimiento): unknown {
  const { frase, valor, descripcion, nota, etiquetas, persona, conAdjuntos } = valores;
  const nada =
    frase.trim() === '' &&
    valor === partida.valor &&
    descripcion.trim() === partida.descripcion.trim() &&
    nota.trim() === partida.nota.trim() &&
    enPartes(etiquetas).join() === enPartes(partida.etiquetas).join() &&
    enPartes(persona).join() === enPartes(partida.persona).join() &&
    !conAdjuntos;
  return nada ? null : valores;
}

// ── Hacerlo fijo ─────────────────────────────────────────────────────────

/** Solo lo que entra y lo que sale: la cuota de una deuda y lo que se aparta ya tienen la suya. */
export const puedeRepetirse = ({ tipo }: Pick<Movimiento, 'tipo'>): boolean =>
  tipo === 'ingreso' || tipo === 'gasto';

const CLASE_DE: Readonly<Record<string, ContenidoFijo['que']>> = {
  vivienda: 'arriendo',
  servicios: 'servicios',
  educacion: 'matricula',
  impuestos: 'impuestos',
};

/** El pago o el ingreso fijo del que este es una vez. */
export const fijoDe = (
  movimiento: ContenidoMovimiento,
  nombre: string,
  cuando: Cuando,
): ContenidoFijo => ({
  clase: 'fijo',
  espacio: movimiento.espacio,
  de: movimiento.tipo === 'ingreso' ? 'ingreso' : 'pago',
  que: CLASE_DE[movimiento.categoria ?? ''] ?? 'otro',
  nombre: nombre.trim().slice(0, LARGO_DEL_NOMBRE),
  valor: movimiento.valor,
  varia: false,
  moneda: movimiento.moneda,
  categoria: movimiento.categoria,
  dar: movimiento.dar,
  cuenta: movimiento.cuenta,
  cuando,
  enPausa: false,
  persona: movimiento.persona,
  nota: '',
});
