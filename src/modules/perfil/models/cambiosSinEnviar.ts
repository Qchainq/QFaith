// Qué hacer con lo que se cambió en este teléfono y el servidor aún no tiene.
//
// Va **por columna**. Cambiar el tema aquí y la zona horaria en la tableta no
// es un conflicto: caben los dos. Solo lo hay si se cambió lo mismo en los dos
// sitios, y entonces no gana el último en llegar: elige la persona
// (invariante 5). Mientras tanto aquí se ve lo que eligió aquí, y el servidor
// conserva lo otro.
import type { CambioSinEnviar, Copia, ValorDeColumna } from '@shared/database/copiaDeCuenta';
import { COLUMNA_DE_APAGADAS, combinarApagadas } from '@shared/services/notificaciones/apagadas';

export type Columnas = Readonly<Record<string, ValorDeColumna>>;

/** Lo mismo cambiado en dos sitios. */
export interface Duda {
  readonly columna: string;
  readonly aqui: ValorDeColumna;
  readonly alli: ValorDeColumna;
}

const valorDe = (fila: object, columna: string): ValorDeColumna =>
  (fila as Columnas)[columna] ?? null;

/**
 * El servidor dice algo que ni estaba cuando se cambió aquí ni salió de aquí.
 *
 * Lo segundo importa: si un envío llega y su respuesta se pierde, lo que hay
 * allí es nuestro, y preguntar por ello sería inventarse otro dispositivo.
 */
const enDuda = (fila: object, columna: string, cambio: CambioSinEnviar): boolean => {
  const alli = valorDe(fila, columna);
  return alli !== cambio.antes && alli !== cambio.enviado;
};

/** La fila como la ve la persona: la del servidor con lo que cambió encima. */
export function conCambios<Fila extends object>({ fila, cambios }: Copia<Fila>): Fila {
  return {
    ...fila,
    ...Object.fromEntries(Object.entries(cambios).map(([columna, { ahora }]) => [columna, ahora])),
  };
}

export function dudas<Fila extends object>({ fila, cambios }: Copia<Fila>): readonly Duda[] {
  return Object.entries(cambios)
    .filter(([columna, cambio]) => enDuda(fila, columna, cambio))
    .map(([columna, { ahora }]) => ({ columna, aqui: ahora, alli: valorDe(fila, columna) }));
}

export function porEnviar<Fila extends object>({ fila, cambios }: Copia<Fila>): Columnas {
  return Object.fromEntries(
    Object.entries(cambios)
      .filter(([columna, cambio]) => !enDuda(fila, columna, cambio))
      .map(([columna, { ahora }]) => [columna, ahora]),
  );
}

/**
 * Apunta lo que se acaba de cambiar.
 *
 * `vista` es la fila que la persona tenía delante. En un formulario puede no
 * ser la última: si mientras lo rellenaba llegó algo de otro dispositivo, lo
 * suyo se escribió sin haberlo visto.
 */
export function anotar<Fila extends object>(
  copia: Copia<Fila>,
  valores: Columnas,
  vista: object = copia.fila,
): Copia<Fila> {
  const cambios = { ...copia.cambios };
  for (const [columna, ahora] of Object.entries(valores)) {
    const previo = cambios[columna] ?? { antes: valorDe(vista, columna), ahora };
    // Volver a lo que ya dice el servidor es no haber cambiado nada, salvo que
    // haya salido un envío: entonces allí puede haber ya otra cosa.
    if (previo.enviado === undefined && ahora === valorDe(copia.fila, columna)) {
      delete cambios[columna];
    } else {
      cambios[columna] = { ...previo, ahora };
    }
  }
  return { fila: copia.fila, cambios };
}

const comoLinea = (valor: ValorDeColumna): string => (typeof valor === 'string' ? valor : '');

/**
 * Los tipos de aviso son varios interruptores en una sola columna. Apagar aquí los de los
 * hábitos y allí los de la oración no es una duda: caben los dos, y se juntan.
 */
function juntar(fila: object, columna: string, cambio: CambioSinEnviar): CambioSinEnviar {
  if (columna !== COLUMNA_DE_APAGADAS || !enDuda(fila, columna, cambio)) return cambio;
  const { antes, ahora, enviado = antes } = cambio;
  const alli = comoLinea(valorDe(fila, columna));
  return {
    antes: alli,
    ahora: combinarApagadas({
      vistas: [comoLinea(antes), comoLinea(enviado)],
      aqui: comoLinea(ahora),
      alli,
    }),
  };
}

/** Lo que queda pendiente al saber lo que dice ahora el servidor. */
export function recibir<Fila extends object>(copia: Copia<Fila> | null, fila: Fila): Copia<Fila> {
  return {
    fila,
    cambios: Object.fromEntries(
      Object.entries(copia?.cambios ?? {})
        .map(([columna, cambio]) => [columna, juntar(fila, columna, cambio)] as const)
        .filter(([columna, { ahora }]) => ahora !== valorDe(fila, columna)),
    ),
  };
}

/** Deja escrito qué se va a enviar **antes** de enviarlo. Ver `enDuda`. */
export function marcarEnvio<Fila extends object>(copia: Copia<Fila>): Copia<Fila> {
  const cambios = { ...copia.cambios };
  for (const [columna, ahora] of Object.entries(porEnviar(copia))) {
    cambios[columna] = { antes: valorDe(copia.fila, columna), ahora, enviado: ahora };
  }
  return { fila: copia.fila, cambios };
}

/** Lo que decidió la persona, viendo los dos valores de `duda`. */
export function resolver<Fila extends object>(
  copia: Copia<Fila>,
  { columna, alli }: Duda,
  eleccion: 'aqui' | 'alli',
): Copia<Fila> {
  const { [columna]: cambio, ...resto } = copia.cambios;
  if (cambio === undefined || eleccion === 'alli') return { fila: copia.fila, cambios: resto };
  // Se apunta contra lo que vio: si allí ha vuelto a cambiar, se le pregunta
  // otra vez en lugar de pisarlo.
  return {
    fila: copia.fila,
    cambios: { ...copia.cambios, [columna]: { antes: alli, ahora: cambio.ahora } },
  };
}
