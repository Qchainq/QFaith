// Los tipos de aviso apagados, tal como se guardan en el teléfono.
//
// En la base son una lista, y aquí una línea de texto: la copia de la cuenta solo guarda
// valores sueltos, y sabe si algo cambió comparándolos. Por eso van siempre en el mismo
// orden: los mismos apagados de otra manera parecerían un cambio.
//
// Puede haber alguno que esta versión no conozca, apagado desde un teléfono más nuevo. Se
// conserva sin enseñarlo: quien no lo entiende no puede volver a encenderlo.

/** Dónde van, en `user_settings`. */
export const COLUMNA_DE_APAGADAS = 'muted_notification_categories';

const SEPARADOR = ',';

export const enUnaLinea = (apagadas: Iterable<string>): string =>
  [...new Set(apagadas)].sort().join(SEPARADOR);

export const deUnaLinea = (linea: string): readonly string[] =>
  linea === '' ? [] : linea.split(SEPARADOR);

/** La misma línea con estos encendidos o apagados, y los demás como estaban. */
export function conAvisos(linea: string, cambios: Readonly<Record<string, boolean>>): string {
  const apagadas = new Set(deUnaLinea(linea));
  for (const [cual, encendido] of Object.entries(cambios)) {
    if (encendido) apagadas.delete(cual);
    else apagadas.add(cual);
  }
  return enUnaLinea(apagadas);
}

/**
 * Lo de aquí y lo de otro teléfono, juntos.
 *
 * Cada tipo solo puede estar encendido o apagado, así que nunca hay que preguntar: vale lo
 * de aquí en los que se han tocado aquí, y lo de allí en los demás. `vistas` es lo que
 * había antes de tocarlos, y lo que se llegó a enviar si no se supo si llegó.
 */
export function combinarApagadas(partes: {
  readonly vistas: readonly string[];
  readonly aqui: string;
  readonly alli: string;
}): string {
  const aqui = new Set(deUnaLinea(partes.aqui));
  const alli = new Set(deUnaLinea(partes.alli));
  const vistas = partes.vistas.map((linea) => new Set(deUnaLinea(linea)));
  const todas = new Set([...aqui, ...alli, ...vistas.flatMap((una) => [...una])]);
  return enUnaLinea(
    [...todas].filter((cual) => {
      const tocada = vistas.some((una) => una.has(cual) !== aqui.has(cual));
      return (tocada ? aqui : alli).has(cual);
    }),
  );
}
