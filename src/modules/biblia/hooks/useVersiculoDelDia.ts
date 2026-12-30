import { useTranslation } from 'react-i18next';

import { referenciaLegible } from '@shared/services/contenido/referencia';

import type { Lugar } from '../models/biblia';
import { pasajeDelDia, textoDelPasaje } from '../models/versiculoDelDia';
import { useCapitulo, useLaQueTrae } from './useBiblia';
import { useTraduccionesPorPreferencia } from './useTraduccionPreferida';

export interface VersiculoDelDia {
  readonly texto: string;
  /** «Juan 3:16». */
  readonly cita: string;
  /** El nombre de la traducción. El aviso de quien la publica está al pie de su capítulo. */
  readonly atribucion: string;
  /** Dónde se lee entero, y por dónde se abre. */
  readonly lugar: Lugar;
  readonly versiculo: number;
  /** El último, si son varios seguidos. */
  readonly hasta: number;
}

/** `null` mientras no se tenga, y si no se puede tener: es un añadido, y no se avisa. */
export function useVersiculoDelDia(dia: string): VersiculoDelDia | null {
  const { t } = useTranslation();
  const pasaje = pasajeDelDia(dia);
  const { libro, capitulo } = pasaje;
  const enOrden = (useTraduccionesPorPreferencia() ?? []).map(({ traduccion }) => traduccion);
  // Si la que se lee no trae ese libro, otra en su mismo idioma antes que ninguna.
  const enSuIdioma = enOrden.filter(({ idioma }) => idioma === enOrden[0]?.idioma);
  const id = useLaQueTrae(
    libro,
    enSuIdioma.map((una) => una.id),
  ).data;
  const traduccion = enSuIdioma.find((una) => una.id === id) ?? null;
  const leido = useCapitulo({ traduccionId: traduccion?.id ?? null, libro, capitulo });

  const texto = textoDelPasaje(pasaje, leido.data ?? []);
  if (traduccion === null || texto === null) return null;
  return {
    texto,
    cita: referenciaLegible(t, pasaje),
    atribucion: traduccion.nombre,
    lugar: { traduccionId: traduccion.id, libro, capitulo },
    versiculo: pasaje.versiculoInicio,
    hasta: pasaje.versiculoFin,
  };
}
