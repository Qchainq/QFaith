// Que dos tareas que leen y vuelven a escribir lo mismo no se crucen.
//
// Leer, cambiar y guardar son tres esperas. Si otra tarea hace lo suyo por en medio,
// una de las dos se pierde sin que nadie lo vea.

export interface OpcionesTurno {
  /**
   * Lo más que se espera a las de antes. Pasado, se sigue sin ellas.
   *
   * Para tareas que hablan con la red: en Android una petición puede no contestar nunca,
   * y no puede dejar parado para siempre a todo lo que venga detrás.
   */
  readonly esperaMaximaMs?: number;
}

/**
 * Devuelve una función que ejecuta las tareas de una en una, en el orden en que llegan.
 *
 * Que una falle no afecta a las siguientes. Una tarea **no puede** pedir turno en la misma
 * cola en la que está: se esperaría a sí misma.
 */
export function crearTurno({ esperaMaximaMs }: OpcionesTurno = {}) {
  let ultima: Promise<unknown> = Promise.resolve();

  return function enTurno<T>(tarea: () => Promise<T>): Promise<T> {
    const lasDeAntes = esperaMaximaMs === undefined ? ultima : comoMucho(ultima, esperaMaximaMs);
    const resultado = lasDeAntes.then(tarea);
    ultima = resultado.catch(() => undefined);
    return resultado;
  };
}

function comoMucho(promesa: Promise<unknown>, ms: number): Promise<unknown> {
  let reloj: ReturnType<typeof setTimeout> | undefined;
  const tope = new Promise<void>((resolver) => {
    reloj = setTimeout(resolver, ms);
  });
  return Promise.race([promesa, tope]).finally(() => clearTimeout(reloj));
}
