// Una reflexión: qué se pregunta, cómo se escribe a medias y cómo queda en el diario.
//
// No tiene tabla suya. Es una entrada del diario, y allí se lee, se busca y se corrige como
// cualquier otra: por eso lo contestado se junta en un solo texto que se entiende solo.
import { z } from 'zod';

import type { TipoEntrada } from '@modules/diario/models/entradaDiario';
import { moverDia } from '@shared/i18n/calendario';
import type { Referencia } from '@shared/services/contenido/referencia';

import type { QueReflexion } from './clave';

/** En el orden en que se piensan: lo que dice, lo que me enseña de mí, y lo que hago hoy. */
export const PREGUNTAS = ['ensena', 'aprende', 'aplica'] as const;

export type Pregunta = (typeof PREGUNTAS)[number];

/** Con poco tiempo, solo esta: es la que saca de la pantalla lo que se ha leído. */
export const LA_DE_HOY: Pregunta = 'aplica';

/** «Estos días» son los siete últimos, contando hoy. */
export const DIAS_DE_LA_SEMANA = 7;

/** El primer día de los siete que acaban en `dia`. */
export const principioDeLaSemana = (dia: string): string => moverDia(dia, 1 - DIAS_DE_LA_SEMANA);

/** Lleva el identificador con el que se guardará: retomarlo no crea otra entrada. */
export const esquemaDePasaje = z.object({
  id: z.string(),
  ensena: z.string(),
  aprende: z.string(),
  aplica: z.string(),
});

export type FormularioDePasaje = z.infer<typeof esquemaDePasaje>;

export const esquemaDeSemana = z.object({ id: z.string(), texto: z.string() });

export type FormularioDeSemana = z.infer<typeof esquemaDeSemana>;

export type FormularioReflexion = FormularioDePasaje | FormularioDeSemana;

/** Con el que se lee lo que quedó a medias. */
export const esquemaDe = (que: QueReflexion): z.ZodType<FormularioReflexion> =>
  que.de === 'semana' ? esquemaDeSemana : esquemaDePasaje;

/** Lo que se ha escrito de verdad, sin el identificador ni lo que está en blanco. */
export const loEscritoEn = ({ id: _id, ...campos }: FormularioReflexion): readonly string[] =>
  Object.values(campos).flatMap((escrito) => {
    const limpio = escrito.trim();
    return limpio === '' ? [] : [limpio];
  });

/** Cada pregunta contestada con lo suyo debajo. Las que se dejaron en blanco no salen. */
export const cuerpoDe = (
  respuestas: Pick<FormularioDePasaje, Pregunta>,
  enunciado: (pregunta: Pregunta) => string,
): string =>
  PREGUNTAS.flatMap((pregunta) => {
    const respuesta = respuestas[pregunta].trim();
    return respuesta === '' ? [] : [`${enunciado(pregunta)}\n${respuesta}`];
  }).join('\n\n');

/** De qué clase es en el diario. */
export const TIPO_EN_EL_DIARIO: Readonly<Record<QueReflexion['de'], TipoEntrada>> = {
  pasaje: 'reflection',
  semana: 'learning',
};

/** La de los últimos siete días, si la hay. */
export interface ReflexionDeLaSemana {
  readonly id: string;
  readonly texto: string;
  /** El día en que acababa la semana de la que habla. */
  readonly fecha: string;
}

/** Una sobre un pasaje. */
export interface ReflexionDePasaje {
  readonly id: string;
  readonly fecha: string;
  readonly pasaje: Referencia;
  /** «Juan 3:16». */
  readonly cita: string;
  readonly texto: string;
}
