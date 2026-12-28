// En qué traducción se lee cuando nadie la ha elegido: al buscar, y en el versículo del día.
import type { Marcador, Traduccion } from '../models/biblia';
import { estaEntera, type BibliaGuardada } from '../models/bibliaGuardada';

export interface TraduccionPreferida {
  readonly traduccion: Traduccion;
  readonly enElTelefono: boolean;
}

/**
 * Antes una que ya esté en el teléfono, para que nada salga de él. A igualdad, la última
 * que se leyó, y si no, una en el idioma de la persona.
 */
export function traduccionPreferida(parametros: {
  readonly traducciones: readonly Traduccion[];
  readonly guardadas: readonly BibliaGuardada[];
  /** Del más reciente al más antiguo. */
  readonly marcadores: readonly Marcador[];
  readonly idioma: string;
}): TraduccionPreferida | null {
  const enteras = new Set(
    parametros.guardadas
      .filter((una) => !una.retirada && estaEntera(una))
      .map(({ traduccion }) => traduccion.id),
  );
  const ultima = parametros.marcadores[0]?.traduccionId;
  const puntos = ({ id, idioma }: Traduccion): number =>
    (enteras.has(id) ? 4 : 0) + (id === ultima ? 2 : 0) + (idioma === parametros.idioma ? 1 : 0);

  const [elegida] = [...parametros.traducciones].sort((una, otra) => puntos(otra) - puntos(una));
  return elegida === undefined
    ? null
    : { traduccion: elegida, enElTelefono: enteras.has(elegida.id) };
}
