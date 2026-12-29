import { useTranslation } from 'react-i18next';

import { referenciaLegible } from '@shared/services/contenido/referencia';

import { atribucionDe, type Lugar } from '../models/biblia';
import { pasajeDelDia, textoDelPasaje } from '../models/versiculoDelDia';
import { useCapitulo } from './useBiblia';
import { useTraduccionPreferida } from './useTraduccionPreferida';

export interface VersiculoDelDia {
  readonly texto: string;
  /** «Juan 3:16». */
  readonly cita: string;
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
  const traduccion = useTraduccionPreferida()?.traduccion ?? null;
  const leido = useCapitulo({ traduccionId: traduccion?.id ?? null, libro, capitulo });

  const texto = textoDelPasaje(pasaje, leido.data ?? []);
  if (traduccion === null || texto === null) return null;
  return {
    texto,
    cita: referenciaLegible(t, pasaje),
    atribucion: atribucionDe(traduccion),
    lugar: { traduccionId: traduccion.id, libro, capitulo },
    versiculo: pasaje.versiculoInicio,
    hasta: pasaje.versiculoFin,
  };
}
