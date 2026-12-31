// Lo que se contesta a cada pregunta de un día, escrito todo junto.
//
// Va en la misma reflexión de siempre, cada respuesta debajo de su pregunta. Así el buscador, la
// copia de los datos, la papelera y lo que se compara entre dos teléfonos no necesitan saber
// nada nuevo, y se entiende leído fuera de aquí. Y si mañana se corrige una pregunta, lo que se
// contestó a la de antes no se pierde: pasa a ser lo que se escribió aparte.

export interface LoEscrito {
  /** Una por pregunta, en su orden. Vacía si no se contestó. */
  readonly respuestas: readonly string[];
  /** Lo demás: lo que no es de ninguna. */
  readonly aparte: string;
}

export function juntarLoEscrito(
  preguntas: readonly string[],
  { respuestas, aparte }: LoEscrito,
): string {
  const contestadas = preguntas.flatMap((pregunta, i) => {
    const respuesta = (respuestas[i] ?? '').trim();
    return respuesta === '' ? [] : [`${pregunta}\n${respuesta}`];
  });
  // Lo de aparte va delante: detrás de una respuesta, al volver a leerlo parecería de ella.
  return [aparte.trim(), ...contestadas].filter((parte) => parte !== '').join('\n\n');
}

/**
 * Al revés: qué se contestó a cada una.
 *
 * @param idiomas Las preguntas del día en cada idioma, el de ahora primero.
 */
export function separarLoEscrito(
  idiomas: readonly (readonly string[])[],
  reflexion: string,
): LoEscrito {
  const cual = new Map<string, number>();
  for (const preguntas of idiomas) {
    for (const [i, pregunta] of preguntas.entries()) if (!cual.has(pregunta)) cual.set(pregunta, i);
  }
  const respuestas: string[] = (idiomas[0] ?? []).map(() => '');
  const aparte: string[] = [];
  // Un trozo por pregunta, y sin ninguna delante, lo de aparte. Un renglón en blanco no separa:
  // también los hay dentro de una respuesta.
  let actual: number | null = null;
  let renglones: string[] = [];
  const cerrar = (): void => {
    const texto = renglones.join('\n').trim();
    renglones = [];
    if (texto === '') return;
    if (actual === null || actual >= respuestas.length) aparte.push(texto);
    else respuestas[actual] = [respuestas[actual], texto].filter(Boolean).join('\n\n');
  };
  for (const renglon of reflexion.split('\n')) {
    const pregunta = cual.get(renglon.trim());
    if (pregunta === undefined) renglones.push(renglon);
    else {
      cerrar();
      actual = pregunta;
    }
  }
  cerrar();
  return { respuestas, aparte: aparte.join('\n\n') };
}
