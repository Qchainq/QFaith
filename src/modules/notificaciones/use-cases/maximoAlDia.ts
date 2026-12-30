// Qué pasa con el máximo de cada día si se guarda este recordatorio.
//
// Solo se dice lo que cambia por él: si ya había uno que no cabía, no es cosa del que se está
// poniendo, y avisar de eso aquí sería echarle la culpa.
import { diaDeLaSemanaDe } from '@shared/i18n/calendario';
import { decidirAvisos } from '@shared/services/notificaciones/planDeAvisos';
import type { Categoria } from '@shared/services/notificaciones/politica';
import { DIAS_POR_DELANTE, type DiaSemana } from '@shared/services/notificaciones/programacion';
import type {
  Preferencias,
  RecordatorioPedido,
} from '@shared/services/notificaciones/servicioNotificaciones';

/** Un día que se puede nombrar: el lunes de todas las semanas, o uno del calendario. */
export type DiaSinSitio = { readonly cada: DiaSemana } | { readonly fecha: string };

export interface PasaDelMaximo {
  /** A cuál le toca callar: al que se está poniendo o a otro que ya estaba. */
  readonly quien: 'este' | 'otro';
  /** Qué días, o `null` si no suena ninguno. */
  readonly dias: readonly DiaSinSitio[] | null;
}

/** Qué tipos tienen sitio antes que otros, si no caben todos. */
const POR_ORDEN: readonly Categoria[] = ['habito', 'lectura', 'oracion', 'sermon'];

const turnoDe = ({ categoria }: RecordatorioPedido): number => {
  const cual = POR_ORDEN.indexOf(categoria);
  return cual === -1 ? POR_ORDEN.length : cual;
};

/**
 * Si uno que no tenía aviso se cuela delante. Al de hace un año que se le pone hoy le toca
 * antes que a los de después: el que se queda sin sitio es otro, y hay que decirlo.
 */
const vaDelante = (este: RecordatorioPedido, otro: RecordatorioPedido): boolean => {
  const turnos = turnoDe(otro) - turnoDe(este);
  if (turnos !== 0) return turnos > 0;
  return (
    este.creadoEn !== undefined && otro.creadoEn !== undefined && este.creadoEn < otro.creadoEn
  );
};

/** Los que ya hay con este en su sitio, que es donde quedará al guardarlo. */
export function conEste(
  pedidos: readonly RecordatorioPedido[],
  este: RecordatorioPedido,
): readonly RecordatorioPedido[] {
  const esEste = ({ entidadId }: RecordatorioPedido): boolean => entidadId === este.entidadId;
  if (pedidos.some(esEste)) return pedidos.map((otro) => (esEste(otro) ? este : otro));
  const detras = pedidos.findIndex((otro) => vaDelante(este, otro));
  return detras === -1
    ? [...pedidos, este]
    : [...pedidos.slice(0, detras), este, ...pedidos.slice(detras)];
}

/** Con nombre propio: todos los lunes que se miran son «los lunes». */
export function agruparDias(fechas: readonly string[]): readonly DiaSinSitio[] {
  const deCada = new Map<DiaSemana, string[]>();
  for (const fecha of [...new Set(fechas)].sort()) {
    const dia = diaDeLaSemanaDe(fecha);
    deCada.set(dia, [...(deCada.get(dia) ?? []), fecha]);
  }
  const todas = Math.floor(DIAS_POR_DELANTE / 7);
  const grupos = [...deCada].map(([cada, suyas]) => ({ cada, suyas, son: suyas.length >= todas }));
  return [
    ...grupos
      .filter(({ son }) => son)
      .map(({ cada }) => ({ cada }))
      .sort((uno, otro) => uno.cada - otro.cada),
    ...grupos
      .filter(({ son }) => !son)
      .flatMap(({ suyas }) => suyas)
      .sort()
      .map((fecha) => ({ fecha })),
  ];
}

export function loQuePasaDelMaximo(
  este: RecordatorioPedido,
  pedidos: readonly RecordatorioPedido[],
  preferencias: Preferencias,
  ahora: Date,
): PasaDelMaximo | null {
  const con = decidirAvisos(conEste(pedidos, este), preferencias, ahora);
  const suyo = con.find(({ pedido }) => pedido === este);
  if (suyo !== undefined && suyo.sinSitio.length > 0) {
    return { quien: 'este', dias: suyo.motivo === undefined ? agruparDias(suyo.sinSitio) : null };
  }

  const sinEl = decidirAvisos(
    pedidos.filter(({ entidadId }) => entidadId !== este.entidadId),
    preferencias,
    ahora,
  );
  const yaCallaba = new Set(
    sinEl.flatMap(({ pedido, sinSitio }) => sinSitio.map((dia) => `${pedido.entidadId}/${dia}`)),
  );
  const callados = con.flatMap(({ pedido, sinSitio }) =>
    sinSitio.filter((dia) => !yaCallaba.has(`${pedido.entidadId}/${dia}`)),
  );
  if (callados.length === 0) return null;
  const dias = agruparDias(callados);
  return {
    quien: 'otro',
    dias: dias.every((dia) => 'cada' in dia) && dias.length === 7 ? null : dias,
  };
}
