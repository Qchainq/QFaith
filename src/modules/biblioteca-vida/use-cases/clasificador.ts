// Reconocer de qué trata un texto por las palabras que usa.
//
// Corre **en el dispositivo**, sobre texto ya descifrado, y es una heurística
// deliberadamente simple: una lista de palabras por tema. No usa IA y no consulta al
// servidor, porque para clasificar habría que enviar el texto (invariante 1).
//
// No entiende ironía ni contexto, y se equivocará. Por eso los temas **acompañan, no
// etiquetan a la persona**: son una forma de reencontrar lo que escribió, y se pueden
// corregir a mano. Nada en la aplicación toma decisiones a partir de ellos.
import { palabrasDe } from '@shared/services/contenido/palabras';
import { generarUuidDesde } from '@shared/services/crypto/aleatoriedad';

import { TEMAS, type Tema } from '../models/biblioteca';
import { DELICADAS, NO_ES, PALABRAS_DE_TEMA } from '../models/palabrasDeTema';

interface Entrada<T> {
  readonly palabras: readonly { readonly escrita: string; readonly esPrincipio: boolean }[];
  /** `null` es de las que se parecen y no son. */
  readonly es: T | null;
}

/**
 * Aquí la tilde dice cuál es: «papa» es una patata, o el Papa, y «mama» puede ser la del
 * médico. Sin ella solo cuentan acompañadas.
 */
const PAPA_Y_MAMA = /(^|[^a-zà-ÿ])((?:pap|mam)á)/g;

/** Prepara las listas una vez. Lo que devuelve dice qué hay en un texto. */
function crearReconocedor<T>(
  listas: readonly (readonly [es: T | null, escritas: readonly string[]])[],
): (texto: string) => ReadonlySet<T> {
  // Por la primera palabra: así cada una de un texto se compara con dos o tres, y no con todas.
  const enteras = new Map<string, Entrada<T>[]>();
  const principios = new Map<string, Entrada<T>[]>();
  for (const [es, escritas] of listas) {
    for (const escrita of escritas) {
      const palabras = escrita.split(' ').map((palabra) => ({
        escrita: palabra.replace('*', ''),
        esPrincipio: palabra.endsWith('*'),
      }));
      const [primera] = palabras;
      if (primera === undefined) continue;
      const donde = primera.esPrincipio ? principios : enteras;
      const juntas = donde.get(primera.escrita);
      if (juntas === undefined) donde.set(primera.escrita, [{ palabras, es }]);
      else juntas.push({ palabras, es });
    }
  }
  const largos = [...new Set([...principios.keys()].map(({ length }) => length))];

  return (texto) => {
    const palabras = palabrasDe(
      texto.toLowerCase().normalize('NFC').replace(PAPA_Y_MAMA, '$1mi $2 '),
    );
    const halladas: { readonly desde: number; readonly hasta: number; readonly es: T | null }[] =
      [];
    const mirar = (unas: readonly Entrada<T>[] | undefined, desde: number): void => {
      for (const { palabras: suyas, es } of unas ?? []) {
        const esta = suyas.every(({ escrita, esPrincipio }, i) =>
          esPrincipio
            ? palabras[desde + i]?.startsWith(escrita) === true
            : palabras[desde + i] === escrita,
        );
        if (esta) halladas.push({ desde, hasta: desde + suyas.length, es });
      }
    };
    palabras.forEach((palabra, desde) => {
      mirar(enteras.get(palabra), desde);
      for (const largo of largos) mirar(principios.get(palabra.slice(0, largo)), desde);
    });

    // Entre dos que se pisan gana la que dice más: «I love the Lord», aunque «love the» no lo
    // sea, y «mi Padre celestial», aunque «mi padre» sí.
    const noSon = halladas.filter(({ es }) => es === null);
    const hay = new Set<T>();
    for (const { desde, hasta, es } of halladas) {
      if (es === null || hay.has(es)) continue;
      const tapada = noSon.some(
        (otra) =>
          otra.hasta - otra.desde > hasta - desde && otra.desde < hasta && otra.hasta > desde,
      );
      if (!tapada) hay.add(es);
    }
    return hay;
  };
}

const temasEn = crearReconocedor<Tema>([
  ...TEMAS.map((tema) => [tema, PALABRAS_DE_TEMA[tema]] as const),
  [null, NO_ES],
]);
const delicadoEn = crearReconocedor([[true, DELICADAS]]);

/**
 * Cambia sola con las palabras. Lo que se reconoció con otras se vuelve a mirar. El número,
 * para cuando cambie cómo se buscan ellas o los pasajes.
 */
export const VERSION_DEL_CLASIFICADOR = generarUuidDesde(
  JSON.stringify([1, PALABRAS_DE_TEMA, NO_ES]),
);

/**
 * Los temas que aparecen en un texto. Si no reconoce ninguno, ninguno: no se inventa. En su
 * orden de siempre, y no en el que salen.
 */
export function clasificar(texto: string): readonly Tema[] {
  const hay = temasEn(texto);
  return TEMAS.filter((tema) => hay.has(tema));
}

/** Habla de algo que duele, y no se le pone delante a nadie que no lo haya buscado. */
export const esDelicado = (texto: string): boolean => delicadoEn(texto).size > 0;
