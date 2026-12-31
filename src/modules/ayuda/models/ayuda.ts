// Lo que se responde en la Ayuda, y para qué se puede escribir.
//
// Las respuestas van dentro de la aplicación: quien busca ayuda puede estar sin conexión,
// y a veces es justo por eso por lo que la busca.

/** Las preguntas, por temas. Sus textos están en i18n, con estos mismos nombres. */
const TODOS = [
  { id: 'privacidad', preguntas: ['quienLee', 'iglesia', 'ia', 'puertas', 'arca'] },
  { id: 'telefono', preguntas: ['olvide', 'estreno', 'perdido', 'sinConexion'] },
  { id: 'guardado', preguntas: ['aSalvo', 'borrado', 'llevar', 'biblioteca', 'predicar'] },
  { id: 'acompanar', preguntas: ['acompanar', 'participar', 'teAcompanan', 'delicado'] },
  { id: 'lectura', preguntas: ['plan', 'leerEnGrupo'] },
  { id: 'iglesia', preguntas: ['crearIglesia', 'quienLidera'] },
  { id: 'avisos', preguntas: ['noLlegan'] },
  { id: 'cuenta', preguntas: ['eliminar'] },
] as const;

type Tema = (typeof TODOS)[number];

/** Lo que no se ofrece no se explica: ni el Acompañante, ni entrar con Google o con Apple. */
export const temasDeAyuda = (
  conAcompanante: boolean,
  conPuertas: boolean,
): readonly {
  readonly id: Tema['id'];
  readonly preguntas: readonly Tema['preguntas'][number][];
}[] =>
  TODOS.map(({ id, preguntas }) => ({
    id,
    preguntas: preguntas.filter(
      (una) => (una !== 'ia' || conAcompanante) && (una !== 'puertas' || conPuertas),
    ),
  }));

export const MOTIVOS = ['pregunta', 'error', 'idea'] as const;
export type Motivo = (typeof MOTIVOS)[number];

/** Lo que hace falta saber para entender un error, y nada que diga de quién es. */
export interface Aplicacion {
  readonly version: string;
  /** «Android 15». */
  readonly sistema: string;
}
