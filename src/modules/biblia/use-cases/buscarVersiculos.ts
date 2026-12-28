// Buscar palabras en el texto bíblico.
//
// Se puede hacer en el teléfono, si la traducción está descargada, o en el servidor. El
// resultado es el mismo; lo que cambia es que en el segundo caso lo que se ha escrito
// sale de aquí, y por eso nunca se hace sin que la persona lo pida.
import { prepararTexto, tienePalabra } from '@shared/services/contenido/palabras';
import { crearRespiro } from '@shared/services/contenido/respiro';

import type { Marcador, Traduccion, Versiculo } from '../models/biblia';
import { estaEntera, type BibliaGuardada } from '../models/bibliaGuardada';
import type { RepositorioBibliaGuardada } from '../repositories/repositorioBibliaGuardada';

/** Como mucho, de una vez. Con más, lo que falta es otra palabra. */
export const MAXIMO_DE_VERSICULOS = 100;

/** Un versículo con su texto ya preparado para comparar. */
export interface VersiculoPreparado extends Versiculo {
  readonly palabras: string;
}

/** Prepara una traducción descargada. Son treinta y un mil versículos: se hace una vez. */
export async function prepararVersiculos(
  guardada: Pick<RepositorioBibliaGuardada, 'recorrer'>,
  biblia: BibliaGuardada,
): Promise<readonly VersiculoPreparado[]> {
  const respirar = crearRespiro();
  const preparados: VersiculoPreparado[] = [];
  await guardada.recorrer(biblia, async (capitulo) => {
    for (const versiculo of capitulo) {
      preparados.push({ ...versiculo, palabras: prepararTexto(versiculo.texto) });
    }
    await respirar();
  });
  return preparados;
}

/** Los que tienen todas las palabras, en el orden en que se leen. */
export function versiculosCon(
  preparados: readonly VersiculoPreparado[],
  palabras: readonly string[],
): readonly Versiculo[] {
  const hallados: Versiculo[] = [];
  if (palabras.length === 0) return hallados;
  for (const versiculo of preparados) {
    if (!palabras.every((palabra) => tienePalabra(versiculo.palabras, palabra))) continue;
    hallados.push(versiculo);
    if (hallados.length === MAXIMO_DE_VERSICULOS) break;
  }
  return hallados;
}

/**
 * En qué traducción se busca: antes una que ya esté en el teléfono, para que nada salga
 * de él. A igualdad, la última que se leyó, y si no, una en el idioma de la persona.
 */
export function traduccionParaBuscar(parametros: {
  readonly traducciones: readonly Traduccion[];
  readonly guardadas: readonly BibliaGuardada[];
  /** Del más reciente al más antiguo. */
  readonly marcadores: readonly Marcador[];
  readonly idioma: string;
}): { readonly traduccion: Traduccion; readonly enElTelefono: boolean } | null {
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
