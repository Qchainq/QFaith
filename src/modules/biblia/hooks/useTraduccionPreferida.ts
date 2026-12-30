import { useTranslation } from 'react-i18next';

import { juntarTraducciones, type BibliaGuardada } from '../models/bibliaGuardada';
import { porPreferencia, type TraduccionPreferida } from '../use-cases/traduccionPreferida';
import { useMarcadores, useTraducciones } from './useBiblia';
import { useGuardadas } from './useBibliaGuardada';

const NINGUNA: readonly BibliaGuardada[] = [];

/** De la que más conviene a la que menos. `null` si aún no se sabe cuáles hay en el teléfono. */
export function useTraduccionesPorPreferencia(): readonly TraduccionPreferida[] | null {
  const { i18n } = useTranslation();
  const deFuera = useTraducciones();
  const guardadas = useGuardadas();
  const marcadores = useMarcadores();

  // Decidir antes podría pedir fuera lo que ya está aquí.
  if (guardadas.isPending || marcadores.isPending) return null;
  const enElTelefono = guardadas.data ?? NINGUNA;
  return porPreferencia({
    traducciones: juntarTraducciones(deFuera.data ?? [], enElTelefono),
    guardadas: enElTelefono,
    marcadores: marcadores.data ?? [],
    idioma: i18n.language,
  });
}

/** `null` también si no hay ninguna donde leer. */
export const useTraduccionPreferida = (): TraduccionPreferida | null =>
  useTraduccionesPorPreferencia()?.[0] ?? null;
