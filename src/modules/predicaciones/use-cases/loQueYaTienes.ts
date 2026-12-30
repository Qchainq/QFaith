// «Lo que ya tienes de este pasaje»: lo que la persona escribió, marcó o preparó antes.
//
// Todo se mira en el teléfono. De la Biblia se sabe a qué versículos va cada cosa sin
// abrirla, así que solo se abren las notas que tocan. En lo demás hay que leer, y antes de
// buscar citas en un texto se descarta el que no puede llevarlas: con miles se nota.
import type { TFunction } from 'i18next';

import type { Marcador } from '@modules/biblia/models/biblia';
import {
  pasajesGuardados,
  type NotaSituada,
  type PasajeGuardado,
  type SubrayadoSituado,
} from '@modules/biblia/models/guardado';
import { crearBuscadorDePasajes } from '@modules/biblia/use-cases/pasajesCitados';
import type { NotaSermon } from '@modules/sermones/models/sermon';
import { referenciaLegible, type Referencia } from '@shared/services/contenido/referencia';
import { crearRespiro } from '@shared/services/contenido/respiro';

import type { Ilustracion, Predicacion } from '../models/predicacion';
import { bloquesDe } from './taller';

const elUltimo = ({ versiculoInicio, versiculoFin }: Referencia): number =>
  Math.max(versiculoInicio ?? 1, versiculoFin ?? versiculoInicio ?? Number.MAX_SAFE_INTEGER);

/** ¿Tienen algún versículo en común? Un capítulo entero los tiene todos. */
export const seTocan = (uno: Referencia, otro: Referencia): boolean =>
  uno.libro === otro.libro &&
  uno.capitulo === otro.capitulo &&
  (uno.versiculoInicio ?? 1) <= elUltimo(otro) &&
  (otro.versiculoInicio ?? 1) <= elUltimo(uno);

export interface DeLaBiblia {
  readonly notas: readonly NotaSituada[];
  /** Favoritos y subrayados, los seguidos juntos y lo último que se tocó, primero. */
  readonly marcados: readonly PasajeGuardado[];
}

const MARCADO = 'todo' as const;

export function deLaBiblia(
  pasajes: readonly Referencia[],
  {
    notas,
    subrayados,
    marcadores,
  }: {
    readonly notas: readonly NotaSituada[];
    readonly subrayados: readonly SubrayadoSituado[];
    readonly marcadores: readonly Marcador[];
  },
): DeLaBiblia {
  const toca = (uno: Referencia): boolean => pasajes.some((pasaje) => seTocan(pasaje, uno));
  return {
    notas: notas
      .filter(toca)
      .sort((una, otra) => (una.actualizadaEn > otra.actualizadaEn ? -1 : 1)),
    marcados: pasajesGuardados(
      {
        subrayados: subrayados.filter(toca),
        // Sin versículo es un capítulo dado por leído, y eso no es haberlo guardado.
        marcadores: marcadores.filter(
          ({ libro, capitulo, versiculo }) =>
            versiculo !== null &&
            toca({ libro, capitulo, versiculoInicio: versiculo, versiculoFin: null }),
        ),
        notas: [],
      },
      MARCADO,
    ),
  };
}

export interface LoEscrito {
  readonly sermones: readonly NotaSermon[];
  readonly predicaciones: readonly Predicacion[];
  readonly ilustraciones: readonly Ilustracion[];
}

const textoDeNota = ({ titulo, texto, destacados }: NotaSermon): string =>
  [titulo, texto, ...destacados].join('\n');

const textoDePredicacion = (una: Predicacion): string =>
  [
    una.titulo,
    una.idea,
    ...bloquesDe(una).flatMap(({ titulo, texto }) => [titulo, texto]),
    una.estudio.apuntes,
    ...una.estudio.respuestas.map(({ texto }) => texto),
  ].join('\n');

const pasajesDePredicacion = (una: Predicacion): readonly Referencia[] => [
  ...una.pasajes,
  ...una.bloques.flatMap(({ pasajes }) => pasajes),
];

/** Prepara la búsqueda para unos pasajes. Lo más reciente, primero. */
export async function loEscritoSobre(
  t: TFunction,
  pasajes: readonly Referencia[],
  { sermones, predicaciones, ilustraciones }: LoEscrito,
): Promise<LoEscrito> {
  if (pasajes.length === 0) return { sermones: [], predicaciones: [], ilustraciones: [] };
  const respirar = crearRespiro();
  const buscarCitas = crearBuscadorDePasajes(t);
  const capitulos = [...new Set(pasajes.map(({ capitulo }) => String(capitulo)))];

  const toca = (enlazados: readonly Referencia[], texto: () => string): boolean => {
    const loToca = (uno: Referencia): boolean => pasajes.some((pasaje) => seTocan(pasaje, uno));
    if (enlazados.some(loToca)) return true;
    const escrito = texto();
    // Quien no escribe ni el número del capítulo no lo está citando.
    return (
      capitulos.some((numero) => escrito.includes(numero)) && buscarCitas(escrito).some(loToca)
    );
  };
  const losQue = async <T>(
    todos: readonly T[],
    enlazadosDe: (uno: T) => readonly Referencia[],
    textoDe: (uno: T) => string,
    cuandoDe: (uno: T) => string,
  ): Promise<readonly T[]> => {
    const suyos: T[] = [];
    for (const uno of todos) {
      if (toca(enlazadosDe(uno), () => textoDe(uno))) suyos.push(uno);
      await respirar();
    }
    return suyos.sort((uno, otro) => (cuandoDe(uno) > cuandoDe(otro) ? -1 : 1));
  };

  return {
    sermones: await losQue(
      sermones,
      (una) => una.pasajes,
      textoDeNota,
      (una) => una.creadaEn,
    ),
    predicaciones: await losQue(
      predicaciones,
      pasajesDePredicacion,
      textoDePredicacion,
      (una) => una.fecha ?? una.creadoEn,
    ),
    ilustraciones: await losQue(
      ilustraciones,
      (una) => una.pasajes,
      ({ titulo, texto }) => `${titulo}\n${texto}`,
      (una) => una.creadoEn,
    ),
  };
}

/** Algo de lo que ya se tenía, escrito para los apuntes: de dónde sale y qué dice. */
export function textoParaLosApuntes(
  t: TFunction,
  {
    titulo = '',
    texto,
    pasaje = null,
  }: {
    readonly titulo?: string;
    readonly texto: string;
    readonly pasaje?: Referencia | null;
  },
): string {
  const deDonde = [titulo.trim(), pasaje === null ? '' : referenciaLegible(t, pasaje)]
    .filter((parte) => parte !== '')
    .join(' · ');
  return [deDonde, texto.trim()].filter((parte) => parte !== '').join('\n');
}
