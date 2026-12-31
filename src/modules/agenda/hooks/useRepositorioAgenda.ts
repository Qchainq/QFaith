// Dónde se guarda la agenda, para los hooks que la leen y la escriben.
import { useMemo } from 'react';

import { useSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import { claveDeDominio, clavesDerivadas } from '@shared/services/keys/servicioClaves';

import { crearRepositorioAgenda, type RepositorioAgenda } from '../repositories/repositorioAgenda';

export const clavesDeAgenda = {
  todo: (usuarioId: string) => ['agenda', usuarioId] as const,
  apuntes: (usuarioId: string) => ['agenda', usuarioId, 'apuntes'] as const,
  organizacion: (usuarioId: string) => ['agenda', usuarioId, 'organizacion'] as const,
};

export function useRepositorioAgenda(): RepositorioAgenda {
  const { motor, almacen, usuarioId } = useSincronizacion();
  return useMemo(
    () =>
      crearRepositorioAgenda({
        motor,
        almacen,
        usuarioId,
        claveAgenda: () => claveDeDominio('agenda'),
        claveHash: () => clavesDerivadas().claveHash,
      }),
    [motor, almacen, usuarioId],
  );
}
