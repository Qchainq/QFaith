// El texto de un pasaje, en la traducción que lee la persona.
import { useTranslation } from 'react-i18next';

import { referenciaLegible, type Referencia } from '@shared/services/contenido/referencia';

import type { Lugar } from '../models/biblia';
import { textoDelPasaje } from '../models/versiculoDelDia';
import { useCapitulo, useLaQueTrae, useTraducciones } from './useBiblia';
import { useEnQueSeLee } from './useTraduccionPreferida';

export interface Pasaje {
  readonly texto: string;
  /** «Juan 3:16». */
  readonly cita: string;
  /** El nombre de la traducción. El aviso de quien la publica está al pie de su capítulo. */
  readonly atribucion: string;
  /** Dónde se lee entero. */
  readonly lugar: Lugar;
}

/**
 * `undefined` mientras se busca, y `null` si no se puede tener: es un añadido, y no se avisa.
 */
export function usePasaje(pasaje: Referencia): Pasaje | null | undefined {
  const { t } = useTranslation();
  const { libro, capitulo } = pasaje;
  const { enCual } = useEnQueSeLee();
  const deFuera = useTraducciones();
  const enOrden = (enCual?.enOrden ?? []).map(({ traduccion }) => traduccion);
  // Si la que se lee no trae ese libro, otra en su mismo idioma antes que ninguna.
  const enSuIdioma = enOrden.filter(({ idioma }) => idioma === enOrden[0]?.idioma);
  const laQueTrae = useLaQueTrae(
    libro,
    enSuIdioma.map((una) => una.id),
  );
  const traduccion = enSuIdioma.find((una) => una.id === laQueTrae.data) ?? null;
  const leido = useCapitulo({ traduccionId: traduccion?.id ?? null, libro, capitulo });

  const texto = textoDelPasaje(pasaje, leido.data ?? []);
  if (traduccion === null || texto === null) {
    // Sin conexión no se está buscando nada: lo que hay es lo que hay.
    const seBusca =
      enCual === null ||
      (enOrden.length === 0 && deFuera.isLoading) ||
      laQueTrae.isLoading ||
      leido.isLoading;
    return seBusca ? undefined : null;
  }
  return {
    texto,
    cita: referenciaLegible(t, pasaje),
    atribucion: traduccion.nombre,
    lugar: { traduccionId: traduccion.id, libro, capitulo },
  };
}
