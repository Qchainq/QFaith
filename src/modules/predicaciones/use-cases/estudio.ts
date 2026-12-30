// Las preguntas del estudio y dónde se guarda lo que se contesta.
//
// Ayudan a pensar. Se pueden saltar todas, y nadie cuenta cuántas quedan.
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

const DE_LA_IDEA: ReadonlySet<string> = new Set(PREGUNTAS_DE_LA_IDEA);
/** Se guardan todas juntas, y cada una es de la parada en la que se pregunta. */
export const contestadoEn = (
  parada: 'estudio' | 'idea',
  { respuestas }: Estudio,
): Estudio['respuestas'] =>
  respuestas.filter(
    ({ pregunta, texto }) =>
      texto.trim() !== '' && DE_LA_IDEA.has(pregunta) === (parada === 'idea'),
  );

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

/** Ya se llevó, y sigue como se trajo. Lo que se cambió después ya es otra cosa. */
export const estaEnLosApuntes = ({ apuntes }: Estudio, texto: string): boolean =>
  apuntes.includes(texto.trim());

/** Lo contrario de llevarlo: por si se tocó sin querer. */
export function sacarDeLosApuntes(estudio: Estudio, texto: string): Estudio {
  const suyo = texto.trim();
  const donde = estudio.apuntes.indexOf(suyo);
  if (suyo === '' || donde === -1) return estudio;
  const partes = [estudio.apuntes.slice(0, donde), estudio.apuntes.slice(donde + suyo.length)];
  return {
    ...estudio,
    apuntes: partes
      .map((parte) => parte.trim())
      .filter((parte) => parte !== '')
      .join('\n\n'),
  };
}
