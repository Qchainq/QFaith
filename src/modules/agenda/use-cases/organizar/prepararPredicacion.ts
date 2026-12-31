// Apartar ratos para preparar una predicación, de aquí a que toque.
//
// Repartidos y no juntos: una idea madura entre un rato y el siguiente, y quien lo deja todo
// para el sábado lo vive con angustia. Nunca en el día de descanso, y si no caben todos se
// dice cuánto falta, sin más.
import { moverDia } from '@shared/i18n/calendario';

import { LARGO_DEL_TITULO, seRepite, serieDe, type Apunte } from '../../models/apunte';
import type { Preparacion } from '../../models/organizacion';
import { proximaVez } from '../../models/repeticion';
import { ratoParaPreparar, type PorGuardar } from './gestionOrganizar';
import {
  comoHueco,
  diasDe,
  dondeCabe,
  libreEse,
  type Ahora,
  type Donde,
  type Hueco,
  type Momento,
} from './huecos';
import {
  aCuartos,
  enHora,
  enMinutos,
  FIN_DEL_DIA,
  loQueDura,
  loQueQueda,
  type Rato,
} from './ratos';

/** Antes no se tiene en la cabeza, y estorbaría a lo de esas semanas. */
const DIAS_DE_ANTES = 14;
/** Más en un día ya no es preparar: es encerrarse. */
const RATOS_AL_DIA = 2;

export interface Reservas {
  readonly huecos: readonly Hueco[];
  /** Los minutos para los que no se ha encontrado sitio. */
  readonly faltan: number;
}

/** Los minutos de cada rato: «cuatro horas de una en una». El último, lo que quede. */
function enRatos(minutos: number, rato: number): readonly number[] {
  const enteros = Math.floor(minutos / rato);
  const resto = minutos - enteros * rato;
  const ratos = Array.from({ length: enteros }, () => rato);
  // Diez minutos sueltos no son un rato: van con el último.
  if (resto >= 15 || ratos.length === 0) return [...ratos, Math.max(15, resto)];
  return ratos;
}

/** Tantos elegidos, a la misma distancia unos de otros. El último siempre está. */
function repartidos<T>(todos: readonly T[], cuantos: number): readonly T[] {
  if (cuantos >= todos.length) return todos;
  if (cuantos === 1) return todos.slice(-1);
  return Array.from(
    { length: cuantos },
    (_, i) => todos[Math.round((i * (todos.length - 1)) / (cuantos - 1))],
  ).filter((uno) => uno !== undefined);
}

/** Los días que valen para prepararla: desde hoy, o un par de semanas antes, hasta la víspera. */
export function diasParaPreparar(hoy: string, fecha: string, hasta?: string): readonly string[] {
  const primero = moverDia(fecha, -DIAS_DE_ANTES);
  const vispera = moverDia(fecha, -1);
  return diasDe(
    primero < hoy ? hoy : primero,
    hasta === undefined || hasta > vispera ? vispera : hasta,
  );
}

/**
 * Dónde apartar esos minutos antes de ese día.
 *
 * Primero uno por día, repartidos. Si no hay tantos días, dos en los que quepan. Sin hora, el
 * mismo día no cuenta: puede ser por la mañana.
 */
export function repartirPreparacion(
  donde: Donde,
  {
    fecha,
    minutos,
    rato,
    hasta,
    momento = null,
  }: Pick<Preparacion, 'minutos' | 'rato'> & {
    readonly fecha: string;
    /** El último día que se puede usar, si no es la víspera. */
    readonly hasta?: string;
    readonly momento?: Momento | null;
  },
): Reservas {
  const pedidos = enRatos(minutos, rato);
  const dias = diasParaPreparar(donde.cuando.hoy, fecha, hasta);
  const libres = new Map(dias.map((dia) => [dia, libreEse(dia, donde)]));
  const elMayor = Math.max(...pedidos);

  const huecos: Hueco[] = [];
  const porPoner = [...pedidos];
  for (let vuelta = 0; vuelta < RATOS_AL_DIA && porPoner.length > 0; vuelta += 1) {
    const conSitio = dias.filter(
      (dia) => dondeCabe(libres.get(dia) ?? [], elMayor, { momento }) !== null,
    );
    for (const dia of repartidos(conSitio, porPoner.length)) {
      const suyos = libres.get(dia) ?? [];
      const dura = porPoner[0];
      const desde = dura === undefined ? null : dondeCabe(suyos, dura, { momento });
      if (dura === undefined || desde === null) continue;
      porPoner.shift();
      huecos.push(comoHueco(dia, desde, dura));
      libres.set(dia, quitar(suyos, { desde, hasta: desde + dura }));
    }
  }
  return {
    huecos: huecos.sort((a, b) => `${a.dia}${a.hora}`.localeCompare(`${b.dia}${b.hora}`)),
    faltan: porPoner.reduce((suma, uno) => suma + uno, 0),
  };
}

export const quitar = (libres: readonly Rato[], rato: Rato): readonly Rato[] =>
  libres.flatMap((uno) => loQueQueda(uno, [rato]));

/** Los ratos ya apartados para esa predicación, de los más cercanos a los más lejanos. */
export const apartadosPara = (
  apuntes: readonly Apunte[],
  predicacionId: string,
): readonly Apunte[] =>
  apuntes
    .filter(({ preparaA, bloque }) => preparaA === predicacionId && bloque !== null)
    .sort((a, b) => `${a.fecha}${a.hora}`.localeCompare(`${b.fecha}${b.hora}`));

/** De una hora a otra, aunque sea pasada la medianoche. Sin la segunda, una hora. */
export const minutosEntre = (hora: string, horaFin: string | null): number =>
  horaFin === null || horaFin === hora
    ? 60
    : (enMinutos(horaFin) - enMinutos(hora) + FIN_DEL_DIA) % FIN_DEL_DIA;

/** Lo que suman, en minutos. De lo que ya pasó también: ese rato se tuvo. */
export const minutosApartados = (apartados: readonly Apunte[]): number =>
  apartados.reduce(
    (suma, { hora, horaFin }) => (hora === null ? suma : suma + minutosEntre(hora, horaFin)),
    0,
  );

/**
 * Los que ya no sirven: los que quedan por venir y caen el día de la predicación o después,
 * porque cambió de día o dejó de tenerlo.
 */
export const fueraDeSitio = (
  apartados: readonly Apunte[],
  { fecha, hoy }: { readonly fecha: string | null; readonly hoy: string },
): readonly Apunte[] =>
  apartados.filter(
    (uno) => uno.fecha !== null && uno.fecha >= hoy && (fecha === null || uno.fecha >= fecha),
  );

/** Cómo está el tiempo apartado para una. */
export interface TiempoApartado {
  /** Los que faltan por llegar, antes de su día. Uno que ha empezado todavía es de ellos. */
  readonly porVenir: readonly Apunte[];
  /** Los que ya no sirven donde están. */
  readonly fuera: readonly Apunte[];
  /** Lo que suman los que sirven, contando los que ya se tuvieron. */
  readonly minutos: number;
  /** De esos minutos, los que ya se tuvieron. */
  readonly tenidos: number;
}

export function tiempoApartado(
  apuntes: readonly Apunte[],
  { id, fecha }: { readonly id: string; readonly fecha: string | null },
  { hoy, ahora }: Ahora,
): TiempoApartado {
  // De uno que se repite, su próxima vez.
  const todos = apartadosPara(apuntes, id).map((uno) =>
    seRepite(uno) ? { ...uno, fecha: proximaVez(serieDe(uno), hoy) ?? uno.fecha } : uno,
  );
  const fuera = fueraDeSitio(todos, { fecha, hoy });
  const sirven = todos.filter((uno) => !fuera.includes(uno));
  const yaAcabo = ({ fecha: dia, hora, horaFin }: Apunte): boolean => {
    if (dia === null || dia > hoy) return false;
    if (dia < hoy || hora === null) return dia < hoy;
    return enMinutos(hora) + minutosEntre(hora, horaFin) <= ahora;
  };
  const tenidos = sirven.filter(yaAcabo);
  return {
    porVenir: sirven.filter((uno) => !tenidos.includes(uno)),
    fuera,
    minutos: minutosApartados(sirven),
    tenidos: minutosApartados(tenidos),
  };
}

const suRato = ({ hora, horaFin }: Hueco): Rato => {
  const desde = enMinutos(hora);
  return { desde, hasta: desde + minutosEntre(hora, horaFin) };
};

/**
 * A qué otros días y horas podría ir un rato, sin pisar lo que hay ni los que se van a apartar
 * con él. Un día sin sitio no sale.
 */
export function dondePodriaIr(
  donde: Donde,
  {
    fecha,
    minutos,
    otros,
  }: {
    readonly fecha: string;
    readonly minutos: number;
    readonly otros: readonly Hueco[];
  },
): ReadonlyMap<string, readonly string[]> {
  const sitios = new Map<string, readonly string[]>();
  for (const dia of diasParaPreparar(donde.cuando.hoy, fecha)) {
    const suyos = otros.filter((otro) => otro.dia === dia).map(suRato);
    const libres = libreEse(dia, donde).flatMap((uno) => loQueQueda(uno, suyos));
    const horas = libres.flatMap((libre) => horasEn(libre, minutos));
    if (horas.length > 0) sitios.set(dia, horas);
  }
  return sitios;
}

/** Cuando empieza el hueco, y luego en punto: de cuarto en cuarto habría que buscar. */
function horasEn(libre: Rato, minutos: number): readonly string[] {
  const horas: string[] = [];
  const rato = { ...libre, desde: aCuartos(libre.desde) };
  while (loQueDura(rato) >= minutos) {
    horas.push(enHora(rato.desde));
    rato.desde = (Math.floor(rato.desde / 60) + 1) * 60;
  }
  return horas;
}

/**
 * Los ratos, listos para guardarse. Los que ya no servían donde estaban se mueven a los
 * primeros, con lo que se apuntara en ellos, y para los demás se hacen nuevos.
 */
export const paraApartar = (
  huecos: readonly Hueco[],
  predicacion: {
    readonly predicacionId: string;
    /** Cómo se verán en la agenda, ya escrito. */
    readonly titulo: string;
  },
  porMover: readonly Apunte[] = [],
): readonly PorGuardar[] => {
  const seMueven = porMover.filter(({ repeticion }) => repeticion === null);
  return huecos.map((hueco, i) => {
    const suyo = seMueven[i];
    const { dia, hora, horaFin } = hueco;
    return {
      clave: `${dia}/${hora}`,
      borrador:
        suyo === undefined
          ? ratoParaPreparar(hueco, {
              ...predicacion,
              titulo: predicacion.titulo.slice(0, LARGO_DEL_TITULO),
            })
          : { ...suyo, fecha: dia, hora, fechaFin: null, horaFin },
    };
  });
};
