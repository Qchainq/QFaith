// Lo que se calcula de un camino para enseñarlo: qué ideas faltan, cuándo mirar un objetivo, qué
// sigue abierto y por dónde se pasó.
import { moverDia } from '@shared/i18n/calendario';

import type { Etapa } from '../models/etapas';
import type { FormularioCierre } from '../models/formularios';
import type { ALaQueAcompano, Acompanamiento } from '../models/hojas';
import {
  estaEnPie,
  type Avance,
  type ContenidoProceso,
  type ContenidoVinculo,
  type Objetivo,
  type RespuestaAObjetivo,
  type Tema,
} from '../models/registros';
import { contestaA, procesoQueVe } from './hojas';
import type { LoQueQuedaAbierto, PonerObjetivo } from './procesos';
import { participa, type LoDeUnaPersona } from './reunir';

/** En semanas enteras: cae en el mismo día de la semana, que es cuando se suelen ver. */
const SEMANAS = { dosSemanas: 2, mes: 4, tresMeses: 13 } as const;
export type CuandoRevisar = keyof typeof SEMANAS;

export const cuandoRevisar = (
  hoy: string,
): readonly { readonly cual: CuandoRevisar; readonly dia: string }[] =>
  (Object.keys(SEMANAS) as CuandoRevisar[]).map((cual) => ({
    cual,
    dia: moverDia(hoy, SEMANAS[cual] * 7),
  }));

const seguido = (texto: string): string => texto.trim().toLocaleLowerCase();

/** El que ya dice eso, si lo hay. Una idea se guarda con sus palabras, y así se reconoce. */
export const elQueDice = <T extends { readonly texto: string }>(
  entre: readonly T[],
  texto: string,
): T | undefined => entre.find((uno) => seguido(uno.texto) === seguido(texto));

/** Lo que sigue en pie al terminar. */
export const loQueQueda = ({
  objetivos,
  temas,
}: Pick<ContenidoProceso, 'objetivos' | 'temas'>): {
  readonly objetivos: readonly Objetivo[];
  readonly temas: readonly Tema[];
} => ({
  objetivos: objetivos.filter(estaEnPie),
  temas: temas.filter(({ hasta }) => hasta === null),
});

/** Lo que se dijo de cada uno al cerrar, como se guarda. */
export const comoQueda = ({
  quedan,
  temasHablados,
}: Pick<FormularioCierre, 'quedan' | 'temasHablados'>): LoQueQuedaAbierto => {
  const los = (cual: 'logrado' | 'dejado'): readonly string[] =>
    Object.keys(quedan).filter((id) => quedan[id] === cual);
  return { logrados: los('logrado'), dejados: los('dejado'), temasHablados };
};

/** Por qué etapas se pasó, y desde qué día. Los ratos sin decir ninguna no se cuentan. */
export const etapasDelCamino = ({
  pasos,
}: Pick<ContenidoProceso, 'pasos'>): readonly { readonly etapa: Etapa; readonly dia: string }[] =>
  pasos.flatMap(({ etapa, dia }) => (etapa === null ? [] : [{ etapa, dia }]));

/** Los de un objetivo, el más reciente primero, como vienen. */
export const avancesDe = (avances: readonly Avance[], objetivoId: string): readonly Avance[] =>
  avances.filter((avance) => avance.objetivoId === objetivoId);

/**
 * Con qué objetivos puede tener que ver algo que se apunta: los que no se dejaron del camino en
 * marcha, y el que ya tuviera puesto, aunque sea de uno que terminó.
 */
export const conCualesTieneQueVer = (
  procesos: readonly Pick<ContenidoProceso, 'objetivos' | 'cierre'>[],
  puesto: string,
): readonly Objetivo[] =>
  procesos.flatMap(({ objetivos, cierre }) =>
    objetivos.filter(
      ({ id, estado }) =>
        id === puesto || (cierre === null && (estado === 'logrado' || estaEnPie({ estado }))),
    ),
  );

/** Lo que la persona enseña, si participa y ya ha llegado. */
export const suyoDe = (
  acompanamientos: readonly Acompanamiento[] | null | undefined,
  { acompanamientoId }: Pick<ContenidoVinculo, 'acompanamientoId'>,
): ALaQueAcompano | null =>
  acompanamientos?.find(
    (uno): uno is ALaQueAcompano => uno.soyMentor && uno.id === acompanamientoId,
  ) ?? null;

/** Lo que contestó a lo que el objetivo dice ahora. Lo de antes de cambiarlo ya no vale. */
export const suRespuesta = (
  suyo: ALaQueAcompano | null,
  objetivo: Pick<Objetivo, 'id' | 'vuelta' | 'texto'>,
): RespuestaAObjetivo | null =>
  suyo?.hoja?.respuestas.filter((una) => contestaA(una, objetivo)).at(-1) ?? null;

export interface PuedeDecir {
  readonly que: 'acordamos' | 'proponer' | 'seguimos' | 'logrado' | 'dejamos' | 'retomar';
  readonly estado: PonerObjetivo;
}

const ACORDAMOS: PuedeDecir = { que: 'acordamos', estado: 'acordado' };
const PROPONER: PuedeDecir = { que: 'proponer', estado: 'propuesto' };
const SEGUIMOS: PuedeDecir = { que: 'seguimos', estado: 'propuesto' };
const LOGRADO: PuedeDecir = { que: 'logrado', estado: 'logrado' };
const DEJAMOS: PuedeDecir = { que: 'dejamos', estado: 'dejado' };

/**
 * Lo que quien acompaña puede decir de un objetivo, lo más probable primero.
 *
 * Si la persona participa, que está de acuerdo lo dice ella: aquí solo se puede volver a
 * proponer. Retomar uno que ya había aceptado, sí.
 */
export function quePuedeDecir(
  { estado, acordadoEl }: Pick<Objetivo, 'estado' | 'acordadoEl'>,
  participa: boolean,
): readonly PuedeDecir[] {
  switch (estado) {
    case 'propuesto':
      // Mientras contesta no hay nada que decir. Si ya no se quiere, se quita.
      return participa ? [] : [ACORDAMOS, DEJAMOS];
    case 'porHablar':
      return [participa ? PROPONER : ACORDAMOS, DEJAMOS];
    case 'acordado':
      return [LOGRADO, participa ? PROPONER : SEGUIMOS, DEJAMOS];
    case 'ahoraNo':
      return participa ? [PROPONER] : [ACORDAMOS, PROPONER];
    case 'logrado':
    case 'dejado':
      return [
        { que: 'retomar', estado: participa && acordadoEl === null ? 'propuesto' : 'acordado' },
      ];
  }
}

/** Si la persona verá cómo termina este camino, con la misma regla con que se le enseña. */
export const veElFinal = (
  procesoId: string,
  lo: Pick<LoDeUnaPersona, 'proceso' | 'terminados' | 'vinculo'>,
): boolean => participa(lo.vinculo) && procesoQueVe(lo)?.id === procesoId;
