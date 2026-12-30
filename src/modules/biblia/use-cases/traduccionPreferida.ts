// En qué traducción se lee cuando nadie la ha elegido: al buscar, y en el versículo del día.
import type { Marcador, Traduccion } from '../models/biblia';
import { estaEntera, type BibliaGuardada } from '../models/bibliaGuardada';

export interface TraduccionPreferida {
  readonly traduccion: Traduccion;
  readonly enElTelefono: boolean;
}

interface DatosParaElegir {
  readonly traducciones: readonly Traduccion[];
  readonly guardadas: readonly BibliaGuardada[];
  /** Del más reciente al más antiguo. */
  readonly marcadores: readonly Marcador[];
  readonly idioma: string;
}

/** Hasta pedir sus libros solo se sabe por el nombre, y para desempatar basta. */
const soloElNuevo = ({ nombre }: Traduccion): boolean =>
  /nuevo testamento|new testament/i.test(nombre) && !/antiguo|old/i.test(nombre);

/**
 * Antes una que ya esté en el teléfono, para que nada salga de él. A igualdad, la última
 * que se leyó, y si no, una en el idioma de la persona: mejor una Biblia entera que una que
 * se queda en el Nuevo Testamento.
 */
export function porPreferencia(parametros: DatosParaElegir): readonly TraduccionPreferida[] {
  const enteras = new Set(
    parametros.guardadas
      .filter((una) => !una.retirada && estaEntera(una))
      .map(({ traduccion }) => traduccion.id),
  );
  const ultima = parametros.marcadores[0]?.traduccionId;
  const puntos = (una: Traduccion): number =>
    (enteras.has(una.id) ? 4 : 0) +
    (una.id === ultima ? 2 : 0) +
    (una.idioma === parametros.idioma ? 1 : 0) -
    (soloElNuevo(una) ? 0.5 : 0);

  return [...parametros.traducciones]
    .sort((una, otra) => puntos(otra) - puntos(una))
    .map((traduccion) => ({ traduccion, enElTelefono: enteras.has(traduccion.id) }));
}

export const traduccionPreferida = (parametros: DatosParaElegir): TraduccionPreferida | null =>
  porPreferencia(parametros)[0] ?? null;
