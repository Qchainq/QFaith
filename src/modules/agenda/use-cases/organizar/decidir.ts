// Qué se puede hacer con algo que se quedó sin hacer su día, y cómo queda.
//
// No todo es de la agenda. Lo que alguien se propuso al oír un sermón se cambia de día en
// Sermones, y el paso de una predicación, en ella: aquí solo se marca lo que se puede marcar
// desde fuera.
import type { AccionSermon, BorradorAccion } from '@modules/sermones/models/sermon';
import { moverDia } from '@shared/i18n/calendario';

import { seRepite, type Apunte, type BorradorApunte } from '../../models/apunte';
import type { Renglon } from '../../models/renglon';

export type Decision =
  | { readonly que: 'pasar'; readonly a: string }
  | { readonly que: 'sinDia' }
  | { readonly que: 'encargar'; readonly quien: string }
  | { readonly que: 'hecha' }
  | { readonly que: 'quitar' };
export type QueSePuede = Decision['que'];

/** Lo que cabe hacer con ello. Con lo que ya no está, nada. */
export function loQueSePuede(
  { de, dia }: Pick<Renglon, 'de' | 'dia'>,
  apunte: Pick<Apunte, 'repeticion'> | undefined,
): ReadonlySet<QueSePuede> {
  const sinDia: readonly QueSePuede[] = dia === '' ? [] : ['sinDia'];
  if (de === 'paso') return new Set(['hecha']);
  if (de === 'sermon') return new Set(['pasar', ...sinDia, 'hecha']);
  if (de !== 'tarea' || apunte === undefined) return new Set();
  // Lo que se repite ya vuelve solo: dejarlo sin día, o en manos de otra persona, sería cambiar
  // todas las demás veces.
  return seRepite(apunte)
    ? new Set(['pasar', 'hecha', 'quitar'])
    : new Set(['pasar', ...sinDia, 'encargar', 'hecha', 'quitar']);
}

/** La tarea como queda. Lo que se encarga se queda sin día: el que tenía ya pasó. */
export function comoQueda(
  apunte: Apunte,
  decision: Extract<Decision, { que: 'pasar' | 'sinDia' | 'encargar' }>,
): BorradorApunte {
  switch (decision.que) {
    case 'pasar':
      return { ...apunte, fecha: decision.a };
    case 'sinDia':
      return { ...apunte, fecha: null };
    case 'encargar':
      return { ...apunte, fecha: null, encargadaA: decision.quien };
  }
}

/** Lo que alguien se propuso, para otro día. Si se le recordaba ese mismo, el aviso va con él. */
export function accionPara(
  { id, texto, fechaLimite, aviso }: AccionSermon,
  dia: string | null,
): BorradorAccion & { readonly id: string } {
  const deEseDia = aviso !== null && aviso.fecha !== null && aviso.fecha === fechaLimite;
  return {
    id,
    texto,
    fechaLimite: dia,
    ...(deEseDia ? { aviso: dia === null ? null : { ...aviso, fecha: dia } } : {}),
  };
}

/** Dónde ha ido a parar cada una, para decirlo al final. */
export const DESTINOS = [
  'hoy',
  'manana',
  'otroDia',
  'sinDia',
  'encargar',
  'hecha',
  'quitar',
] as const;
export type Destino = (typeof DESTINOS)[number];

export const destinoDe = (decision: Decision, hoy: string): Destino => {
  if (decision.que !== 'pasar') return decision.que;
  if (decision.a === hoy) return 'hoy';
  return decision.a === moverDia(hoy, 1) ? 'manana' : 'otroDia';
};

/** Cuántas a cada sitio, en el orden en que se dicen. Las que no tienen ninguna no están. */
export const resumenDe = (
  decisiones: readonly Decision[],
  hoy: string,
): readonly { readonly destino: Destino; readonly cuantas: number }[] => {
  const destinos = decisiones.map((una) => destinoDe(una, hoy));
  return DESTINOS.flatMap((destino) => {
    const cuantas = destinos.filter((uno) => uno === destino).length;
    return cuantas === 0 ? [] : [{ destino, cuantas }];
  });
};
