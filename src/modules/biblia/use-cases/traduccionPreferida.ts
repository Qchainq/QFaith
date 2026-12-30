// En qué traducción se lee, en toda la aplicación: la Biblia, el versículo del día, el
// buscador y lo que se abre desde otro sitio.
import type { Traduccion } from '../models/biblia';
import { estaEntera, type BibliaGuardada } from '../models/bibliaGuardada';

export interface TraduccionPreferida {
  readonly traduccion: Traduccion;
  readonly enElTelefono: boolean;
}

export interface EnCualSeLee {
  /** De la que más conviene a la que menos. */
  readonly enOrden: readonly TraduccionPreferida[];
  /** La que se eligió, si ahora no se puede leer y se usa otra. Sigue siendo la elegida. */
  readonly enVezDe: Traduccion | null;
}

interface DatosParaElegir {
  readonly traducciones: readonly Traduccion[];
  readonly guardadas: readonly BibliaGuardada[];
  /** `null` si nunca se ha elegido ninguna. */
  readonly elegida: Traduccion | null;
  /** No hay conexión, o la elegida no contesta: solo se lee lo que está en el teléfono. */
  readonly sinLlegar: boolean;
  /** En la que se leyó la última vez. */
  readonly ultima: string | undefined;
  readonly idioma: string;
}

/** Hasta pedir sus libros solo se sabe por el nombre, y para desempatar basta. */
const soloElNuevo = ({ nombre }: Traduccion): boolean =>
  /nuevo testamento|new testament/i.test(nombre) && !/antiguo|old/i.test(nombre);

/**
 * Manda la elegida, aunque haya otra descargada. Si ahora no se puede leer se usa por esta
 * vez una que sí, y no deja de ser la elegida; si no hay ninguna que se pueda, se queda ella.
 *
 * Si nunca se ha elegido, antes una que ya esté en el teléfono, para que nada salga de él. A
 * igualdad, la última que se leyó, y si no, una en el idioma de la persona: mejor una Biblia
 * entera que una que se queda en el Nuevo Testamento.
 */
export function enCualSeLee(parametros: DatosParaElegir): EnCualSeLee {
  const { traducciones, elegida, sinLlegar, ultima, idioma } = parametros;
  const enteras = new Set(
    parametros.guardadas
      .filter((una) => !una.retirada && estaEntera(una))
      .map(({ traduccion }) => traduccion.id),
  );
  const sePublica = traducciones.some(({ id }) => id === elegida?.id);
  const hayOtra = sePublica ? sinLlegar && enteras.size > 0 : traducciones.length > 0;
  const enVezDe = elegida !== null && !enteras.has(elegida.id) && hayOtra ? elegida : null;

  const puntos = (una: Traduccion): number =>
    (una.id === elegida?.id && enVezDe === null ? 8 : 0) +
    (enteras.has(una.id) ? 4 : 0) +
    (una.id === ultima ? 2 : 0) +
    (una.idioma === idioma ? 1 : 0) -
    (soloElNuevo(una) ? 0.5 : 0);

  return {
    enOrden: [...traducciones]
      .sort((una, otra) => puntos(otra) - puntos(una))
      .map((traduccion) => ({ traduccion, enElTelefono: enteras.has(traduccion.id) })),
    enVezDe,
  };
}
