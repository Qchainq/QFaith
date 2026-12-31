// Juntar lo que se escribió aquí con lo que hay guardado, parte por parte.
//
// De cada parte se sabe cómo estaba al empezar (`antes`), cómo ha quedado aquí (`aqui`) y
// cómo está ahora lo guardado (`alli`). Si solo la tocó uno, vale la suya. Si la tocaron los
// dos y no dicen lo mismo, **choca**: se deja la de aquí y se dice, para que quien llama
// guarde las dos y decida la persona (invariante 5).

export interface Junto<T> {
  readonly valor: T;
  /** Los dos cambiaron lo mismo, y no igual. */
  readonly choca: boolean;
}

export type Juntador<T> = (antes: T, aqui: T, alli: T) => Junto<T>;

/** Dicen lo mismo, tengan sus partes en el orden que las tengan. */
export function esLoMismo(uno: unknown, otro: unknown): boolean {
  if (Object.is(uno, otro)) return true;
  if (typeof uno !== 'object' || typeof otro !== 'object' || uno === null || otro === null) {
    return false;
  }
  if (Array.isArray(uno) !== Array.isArray(otro)) return false;
  const deUno = Object.entries(uno).filter(([, valor]) => valor !== undefined);
  const deOtro = new Map(Object.entries(otro).filter(([, valor]) => valor !== undefined));
  return (
    deUno.length === deOtro.size &&
    deUno.every(([campo, valor]) => deOtro.has(campo) && esLoMismo(valor, deOtro.get(campo)))
  );
}

/** Algo que se cambia entero: un título, una hora. */
export function juntarValor<T>(antes: T, aqui: T, alli: T): Junto<T> {
  if (esLoMismo(aqui, antes) || esLoMismo(aqui, alli)) return { valor: alli, choca: false };
  return { valor: aqui, choca: !esLoMismo(alli, antes) };
}

type JuntadoresDe<T> = { readonly [Campo in keyof T]?: Juntador<T[Campo]> };

/** Algo con varias partes que se cambian cada una por su lado. */
export const juntarCampos =
  <T extends object>(suyos: JuntadoresDe<T> = {}): Juntador<T> =>
  (antes, aqui, alli) => {
    let choca = false;
    const valor = { ...alli };
    for (const campo of Object.keys(aqui) as (keyof T)[]) {
      const juntar: Juntador<T[typeof campo]> = suyos[campo] ?? juntarValor;
      const junto = juntar(antes[campo], aqui[campo], alli[campo]);
      valor[campo] = junto.valor;
      choca ||= junto.choca;
    }
    return { valor, choca };
  };

/** Los de `otros` que faltan en `unos`, cada uno detrás del que allí tenía delante. */
function intercalar(unos: readonly string[], otros: readonly string[]): readonly string[] {
  const juntos = [...unos];
  otros.forEach((clave, i) => {
    if (juntos.includes(clave)) return;
    const delante = otros[i - 1];
    juntos.splice(delante === undefined ? 0 : juntos.indexOf(delante) + 1, 0, clave);
  });
  return juntos;
}

/**
 * Una lista de cosas que se reconocen por su clave: bloques, pasos, pasajes.
 *
 * Lo que uno quitó y el otro estaba cambiando no se pierde: se queda. Es más fácil volver a
 * quitarlo que volver a escribirlo.
 */
export const juntarLista =
  <T>(
    claveDe: (uno: T) => string,
    juntarUno: Juntador<T> = juntarValor,
    /**
     * Los dos lo añadieron con la misma clave, sin uno de antes. Si no se dice cómo se juntan,
     * solo vale si son iguales.
     */
    juntarNuevos: (aqui: T, alli: T) => Junto<T> = (aqui, alli) => ({
      valor: aqui,
      choca: !esLoMismo(aqui, alli),
    }),
  ): Juntador<readonly T[]> =>
  (antes, aqui, alli) => {
    if (esLoMismo(aqui, antes)) return { valor: alli, choca: false };
    if (esLoMismo(alli, antes)) return { valor: aqui, choca: false };

    const porClave = (unos: readonly T[]) => new Map(unos.map((uno) => [claveDe(uno), uno]));
    const enAntes = porClave(antes);
    const enAqui = porClave(aqui);
    const enAlli = porClave(alli);
    let choca = false;

    const quedan = new Map<string, T>();
    for (const clave of new Set([...enAqui.keys(), ...enAlli.keys()])) {
      const previo = enAntes.get(clave);
      const deAqui = enAqui.get(clave);
      const deAlli = enAlli.get(clave);
      if (deAqui !== undefined && deAlli !== undefined) {
        const junto =
          previo === undefined ? juntarNuevos(deAqui, deAlli) : juntarUno(previo, deAqui, deAlli);
        choca ||= junto.choca;
        quedan.set(clave, junto.valor);
        continue;
      }
      const elQueEsta = deAqui ?? deAlli;
      // Está solo en un lado: o es nuevo, o el otro lo quitó y este lo estaba cambiando.
      if (elQueEsta !== undefined && (previo === undefined || !esLoMismo(elQueEsta, previo))) {
        quedan.set(clave, elQueEsta);
      }
    }

    const ordenDe = (unos: ReadonlyMap<string, T>) =>
      [...unos.keys()].filter((clave) => quedan.has(clave));
    const loMovieronAqui = !esLoMismo(
      [...enAntes.keys()].filter((clave) => enAqui.has(clave)),
      [...enAqui.keys()].filter((clave) => enAntes.has(clave)),
    );
    const orden = loMovieronAqui
      ? intercalar(ordenDe(enAqui), ordenDe(enAlli))
      : intercalar(ordenDe(enAlli), ordenDe(enAqui));
    return { valor: orden.map((clave) => quedan.get(clave) as T), choca };
  };
