import { useTranslation } from 'react-i18next';

import { juntarTraducciones, type BibliaGuardada } from '../models/bibliaGuardada';
import { traduccionPreferida, type TraduccionPreferida } from '../use-cases/traduccionPreferida';
import { useMarcadores, useTraducciones } from './useBiblia';
import { useGuardadas } from './useBibliaGuardada';

const NINGUNA: readonly BibliaGuardada[] = [];

/** `null` si no hay ninguna donde leer, o si aún no se sabe cuáles hay en el teléfono. */
export function useTraduccionPreferida(): TraduccionPreferida | null {
  const { i18n } = useTranslation();
  const deFuera = useTraducciones();
  const guardadas = useGuardadas();
  const marcadores = useMarcadores();

  // Decidir antes podría pedir fuera lo que ya está aquí.
  if (guardadas.isPending || marcadores.isPending) return null;
  const enElTelefono = guardadas.data ?? NINGUNA;
  return traduccionPreferida({
    traducciones: juntarTraducciones(deFuera.data ?? [], enElTelefono),
    guardadas: enElTelefono,
    marcadores: marcadores.data ?? [],
    idioma: i18n.language,
  });
}
