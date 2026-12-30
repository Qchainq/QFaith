// Lo último que se supo de los eventos de la iglesia. No sale de este teléfono.
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo } from 'react';

import { useSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import { claveDeDominio, clavesDerivadas } from '@shared/services/keys/servicioClaves';

import {
  crearRepositorioEventosGuardados,
  type EventosDeUna,
} from '../repositories/repositorioEventosGuardados';

export interface EventosGuardados {
  /** `undefined` mientras se leen, y `null` si no se ha sabido nunca. */
  readonly ultimos: readonly EventosDeUna[] | null | undefined;
  /** Lo que se sabe ahora de todas las iglesias. Nunca lanza. */
  readonly recordar: (sabido: readonly EventosDeUna[]) => void;
}

export function useEventosGuardados(): EventosGuardados {
  const { almacen, usuarioId } = useSincronizacion();
  const cliente = useQueryClient();
  const repositorio = useMemo(
    () =>
      crearRepositorioEventosGuardados({
        almacen,
        usuarioId,
        claveAgenda: () => claveDeDominio('agenda'),
        claveHash: () => clavesDerivadas().claveHash,
      }),
    [almacen, usuarioId],
  );
  // Aparte de lo demás de la iglesia: no hay que leerlo otra vez porque cambie algo allí.
  const clave = useMemo(() => ['eventosGuardados', usuarioId] as const, [usuarioId]);
  const { data, isError } = useQuery({ queryKey: clave, queryFn: () => repositorio.leer() });
  // No poder leerlo no puede dejar fuera lo que llega por la red.
  const ultimos = isError ? null : data;

  const recordar = useCallback(
    (sabido: readonly EventosDeUna[]): void => {
      const antes = cliente.getQueryData<readonly EventosDeUna[] | null>(clave);
      // Quien nunca ha tenido iglesia no tiene nada que guardar.
      if (sabido.length === 0 && antes === null) return;
      if (JSON.stringify(antes) === JSON.stringify(sabido)) return;
      // Antes de escribirlo: la agenda e Inicio lo saben a la vez, y basta con una.
      cliente.setQueryData(clave, sabido);
      // Es una copia de lo que ya se ve. Si no se puede guardar, a la próxima se intenta.
      repositorio.guardar(sabido).catch(() => undefined);
    },
    [clave, cliente, repositorio],
  );
  return { ultimos, recordar };
}
