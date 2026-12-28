// Puente entre la búsqueda y lo que se puede encontrar.
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import {
  useMisPlanes,
  usePlanesDisponibles,
  usePlanesGuardados,
} from '@modules/planes/hooks/usePlanes';
import { useSermonesPublicados } from '@modules/sermones/hooks/useSermones';
import { useSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import { cargaFallida, type CargaFallida } from '@shared/errores/fallos';
import { useAlVolverAVerse } from '@shared/navigation/alVolverAVerse';
import { claveDeDominio } from '@shared/services/keys/servicioClaves';

import type { Documento } from '../models/busqueda';
import { prepararIndice, type Indice } from '../use-cases/indice';
import { planesQueSeEncuentran, sermonesQueSeEncuentran } from '../use-cases/publicado';

const claveDelIndice = (usuarioId: string) => ['busqueda', usuarioId, 'indice'] as const;

export interface LoQueSeEncuentra {
  readonly documentos: readonly Documento[];
  readonly ilegibles: number;
  readonly cargando: boolean;
  /** Lo propio no se ha podido leer. Lo demás se puede encontrar igual. */
  readonly sinCargar: CargaFallida | null;
  /** Cómo se llama el plan de una inscripción, si se sabe. */
  readonly planDe: (inscripcionId: string) => string | null;
}

export function useLoQueSeEncuentra(): LoQueSeEncuentra {
  const { i18n } = useTranslation();
  const { almacen, usuarioId } = useSincronizacion();
  const cliente = useQueryClient();

  const indice = useQuery({
    queryKey: claveDelIndice(usuarioId),
    queryFn: () =>
      prepararIndice(
        { almacen, usuarioId, claveDeDominio },
        cliente.getQueryData<Indice>(claveDelIndice(usuarioId)),
      ),
    // Al cerrar la búsqueda no queda nada de esto.
    staleTime: 0,
    gcTime: 0,
    // Comparar lo de antes con lo de ahora, texto a texto, cuesta más que cambiarlo.
    structuralSharing: false,
  });
  const { refetch } = indice;
  useAlVolverAVerse(useCallback(() => void refetch({ cancelRefetch: false }), [refetch]));

  // Lo publicado es un añadido: si no llega, no se dice. Nada de lo propio falta.
  const catalogo = usePlanesDisponibles(i18n.language).data;
  const guardados = usePlanesGuardados().data;
  const mios = useMisPlanes().data;
  const sermones = useSermonesPublicados().data;

  const publicado = useMemo(
    () => [
      ...planesQueSeEncuentran(
        [...(catalogo ?? []), ...[...(guardados?.values() ?? [])].map(({ plan }) => plan)],
        mios ?? [],
      ),
      ...sermonesQueSeEncuentran(sermones ?? []),
    ],
    [catalogo, guardados, mios, sermones],
  );
  const documentos = useMemo(
    () => [...(indice.data?.documentos ?? []), ...publicado],
    [indice.data, publicado],
  );

  return {
    documentos,
    ilegibles: indice.data?.ilegibles ?? 0,
    cargando: indice.isPending,
    sinCargar: cargaFallida(indice),
    planDe: (inscripcionId) => {
      const planId = mios?.find(({ id }) => id === inscripcionId)?.planId;
      return planId === undefined
        ? null
        : (guardados?.get(planId)?.plan.titulo ??
            catalogo?.find(({ id }) => id === planId)?.titulo ??
            null);
    },
  };
}
