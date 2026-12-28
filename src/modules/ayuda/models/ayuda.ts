// Lo que se responde en la Ayuda, y para qué se puede escribir.
//
// Las respuestas van dentro de la aplicación: quien busca ayuda puede estar sin conexión,
// y a veces es justo por eso por lo que la busca.

/** Las preguntas, por temas. Sus textos están en i18n, con estos mismos nombres. */
export const TEMAS = [
  { id: 'urgente', preguntas: ['ahora'] },
  { id: 'privacidad', preguntas: ['quienLee', 'iglesia', 'ia', 'arca'] },
  { id: 'telefono', preguntas: ['olvide', 'estreno', 'perdido'] },
  { id: 'guardado', preguntas: ['sinConexion', 'aSalvo', 'borrado', 'llevar'] },
  { id: 'avisos', preguntas: ['noLlegan'] },
  { id: 'cuenta', preguntas: ['eliminar'] },
] as const;

export const MOTIVOS = ['pregunta', 'error', 'idea'] as const;
export type Motivo = (typeof MOTIVOS)[number];

/** Lo que hace falta saber para entender un error, y nada que diga de quién es. */
export interface Aplicacion {
  readonly version: string;
  /** «Android 15». */
  readonly sistema: string;
}
