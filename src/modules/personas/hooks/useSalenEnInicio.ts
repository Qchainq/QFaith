// Si las personas salen en Inicio, y ponerlas o quitarlas.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';

import { useSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import { mensajeDeFallo } from '@shared/errores/fallos';
import { claveDeDominio, clavesDerivadas } from '@shared/services/keys/servicioClaves';

import { crearRepositorioEnInicio } from '../repositories/repositorioEnInicio';

export interface SalenEnInicio {
  /** `null` mientras no se sabe: enseñarlas a quien las quitó sería peor que esperar. */
  readonly salen: boolean | null;
  /** Todavía se está mirando. Si no se pudo, ya no: no salen, y se sigue sin saber. */
  readonly porSaber: boolean;
  readonly cambiar: (salen: boolean) => void;
  /** Clave de i18n del último cambio, si no se pudo. */
  readonly fallo: string | null;
}

export function useSalenEnInicio(): SalenEnInicio {
  const { almacen, usuarioId } = useSincronizacion();
  const cliente = useQueryClient();
  const queryKey = ['personas-en-inicio', usuarioId];
  const repositorio = useMemo(
    () =>
      crearRepositorioEnInicio({
        almacen,
        usuarioId,
        clave: () => claveDeDominio('agenda'),
        claveHash: () => clavesDerivadas().claveHash,
      }),
    [almacen, usuarioId],
  );
  const { data, isPending } = useQuery({ queryKey, queryFn: repositorio.salen });
  const cambio = useMutation({
    mutationFn: repositorio.cambiar,
    onSettled: () => cliente.invalidateQueries({ queryKey }),
  });
  return {
    // Con el toque, sin esperar a que se guarde. Si no se pudiera guardar, vuelve a como estaba.
    salen: cambio.isPending ? cambio.variables : (data ?? null),
    porSaber: isPending,
    cambiar: cambio.mutate,
    fallo: cambio.isError ? mensajeDeFallo(cambio.error, 'errores.cambio') : null,
  };
}
