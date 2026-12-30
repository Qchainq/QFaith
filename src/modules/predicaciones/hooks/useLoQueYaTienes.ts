// Lo que ya se tiene de unos pasajes, venga del módulo que venga.
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import {
  useMarcadores,
  useNotasSituadas,
  useRepositorioNotas,
  useSubrayadosSituados,
} from '@modules/biblia/hooks/useBiblia';
import type { NotaBiblica } from '@modules/biblia/models/biblia';
import type { PasajeGuardado } from '@modules/biblia/models/guardado';
import { useNotas } from '@modules/sermones/hooks/useSermones';
import { useSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import { cargaFallida, type CargaFallida } from '@shared/errores/fallos';
import { claveDeReferencia, type Referencia } from '@shared/services/contenido/referencia';

import { deLaBiblia, loEscritoSobre, type LoEscrito } from '../use-cases/loQueYaTienes';
import { usePredicaciones } from './usePredicaciones';

export interface LoQueYaTienes extends LoEscrito {
  /** Las notas de la Biblia que se pueden abrir. */
  readonly notas: readonly NotaBiblica[];
  /** Favoritos y subrayados. El texto se pide en la traducción en que se guardaron. */
  readonly marcados: readonly PasajeGuardado[];
  /** Cuántas cosas hay entre todo. */
  readonly cuantos: number;
  readonly buscando: boolean;
  /** Lo que no se ha podido leer. Lo demás se enseña igual. */
  readonly sinCargar: CargaFallida | null;
}

const NADA = [] as const;
const NADA_ESCRITO: LoEscrito &
  Pick<LoQueYaTienes, 'notas'> & { readonly deCuales: string | null } = {
  deCuales: null,
  notas: NADA,
  sermones: NADA,
  predicaciones: NADA,
  ilustraciones: NADA,
};

/** `menosEsta` es la que se está preparando: no se encuentra a sí misma. */
export function useLoQueYaTienes(pasajes: readonly Referencia[], menosEsta: string): LoQueYaTienes {
  const { t, i18n } = useTranslation();
  const { usuarioId } = useSincronizacion();
  const repositorioNotas = useRepositorioNotas();
  const situadas = useNotasSituadas();
  const subrayados = useSubrayadosSituados();
  const marcadores = useMarcadores();
  const sermones = useNotas();
  const mias = usePredicaciones();

  const deLaSuya = useMemo(
    () =>
      deLaBiblia(pasajes, {
        notas: situadas.data ?? NADA,
        subrayados: subrayados.data ?? NADA,
        marcadores: marcadores.data ?? NADA,
      }),
    [pasajes, situadas.data, subrayados.data, marcadores.data],
  );

  const deCuales = pasajes.map(claveDeReferencia).join(' ');
  const escrito = useQuery({
    queryKey: [
      // Aparte de las predicaciones: se guarda una cada poco, y así se mira una vez y no dos.
      'loQueYaTienes',
      usuarioId,
      menosEsta,
      deCuales,
      i18n.language,
      // Lo que se mira ya está leído: se vuelve a mirar cuando cambia.
      situadas.dataUpdatedAt,
      sermones.dataUpdatedAt,
      mias.dataUpdatedAt,
    ],
    queryFn: async () => ({
      deCuales,
      ...(await loEscritoSobre(t, pasajes, {
        sermones: sermones.data?.notas ?? NADA,
        predicaciones: (mias.data?.todos ?? NADA).filter(({ id }) => id !== menosEsta),
        ilustraciones: mias.data?.ilustraciones ?? NADA,
      })),
      // Las que este teléfono no puede abrir no tienen nada que enseñar aquí.
      notas: (await Promise.all(deLaSuya.notas.map(({ id }) => repositorioNotas.nota(id)))).filter(
        (nota) => nota !== null,
      ),
    }),
    enabled: !situadas.isPending && !sermones.isPending && !mias.isPending,
    placeholderData: keepPreviousData,
    // Al salir no queda otra copia de lo escrito.
    gcTime: 0,
    structuralSharing: false,
  });

  const { deCuales: _, ...suyo } = escrito.data ?? NADA_ESCRITO;
  return {
    ...suyo,
    marcados: deLaSuya.marcados,
    cuantos:
      suyo.notas.length +
      deLaSuya.marcados.length +
      suyo.sermones.length +
      suyo.predicaciones.length +
      suyo.ilustraciones.length,
    buscando:
      [situadas, subrayados, marcadores, sermones, mias].some(({ isPending }) => isPending) ||
      // Mirarlo otra vez porque se ha guardado algo no hace falta decirlo.
      (escrito.data?.deCuales !== deCuales && !escrito.isError),
    sinCargar: cargaFallida(situadas, subrayados, marcadores, sermones, mias, escrito),
  };
}
