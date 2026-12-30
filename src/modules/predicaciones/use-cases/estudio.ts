// Las preguntas del estudio y dónde se guarda lo que se contesta.
//
// Ayudan a pensar. Se pueden saltar todas, y nadie cuenta cuántas quedan.
import { claveDeReferencia, type Referencia } from '@shared/services/contenido/referencia';
import type { Estudio } from '@shared/services/contenido/predicacion';

/** Observa, entiende y aplica. El texto de cada una, en `predicaciones.estudio.preguntas`. */
export const PREGUNTAS_DEL_ESTUDIO = {
  observa: ['quienHabla', 'queSeRepite', 'antesYDespues'],
  entiende: ['aLosPrimeros', 'queEnsenaDeDios', 'conQueSeUne'],
  aplica: ['queCambiaElLunes', 'quienLoNecesita', 'queMeDice'],
} as const;
export type EtapaDelEstudio = keyof typeof PREGUNTAS_DEL_ESTUDIO;
export const ETAPAS_DEL_ESTUDIO = Object.keys(PREGUNTAS_DEL_ESTUDIO) as readonly EtapaDelEstudio[];

/** Las dos que ayudan a encontrar la idea. Lo que se contesta va con lo demás. */
export const PREGUNTAS_DE_LA_IDEA = ['deQueHabla', 'queDiceDeEso'] as const;

export type Pregunta =
  (typeof PREGUNTAS_DEL_ESTUDIO)[EtapaDelEstudio][number] | (typeof PREGUNTAS_DE_LA_IDEA)[number];

export const respuestaA = ({ respuestas }: Estudio, pregunta: Pregunta): string =>
  respuestas.find((una) => una.pregunta === pregunta)?.texto ?? '';

export function responder(estudio: Estudio, pregunta: Pregunta, texto: string): Estudio {
  const { respuestas } = estudio;
  const estaba = respuestas.some((una) => una.pregunta === pregunta);
  return {
    ...estudio,
    respuestas: estaba
      ? respuestas.map((una) => (una.pregunta === pregunta ? { ...una, texto } : una))
      : [...respuestas, { pregunta, texto }],
  };
}

/** Pone algo al final de los apuntes, en su propio párrafo. Lo que ya está no se repite. */
export function llevarALosApuntes(estudio: Estudio, texto: string): Estudio {
  const nuevo = texto.trim();
  if (nuevo === '' || estudio.apuntes.includes(nuevo)) return estudio;
  const hay = estudio.apuntes.trimEnd();
  return { ...estudio, apuntes: hay === '' ? nuevo : `${hay}\n\n${nuevo}` };
}

/** Pone o quita un pasaje de los de la predicación. */
export function alternarPasaje(
  pasajes: readonly Referencia[],
  pasaje: Referencia,
): readonly Referencia[] {
  const clave = claveDeReferencia(pasaje);
  const sinEl = pasajes.filter((uno) => claveDeReferencia(uno) !== clave);
  return sinEl.length === pasajes.length ? [...pasajes, pasaje] : sinEl;
}
