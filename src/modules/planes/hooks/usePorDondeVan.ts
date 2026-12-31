// Por qué capítulo se va de cada plan en marcha. Para la lista y para Inicio, que no abren los
// días de un plan: aquí se abre uno de cada, el de ahora, y no los trescientos de un año.
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import { useSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';

import type { PorDondeVa } from '../models/lectura';
import { claveDeDia } from '../models/plan';
import { porDondeVa } from '../use-cases/porDondeVa';
import type { PlanConRecorrido } from '../use-cases/recorrido';
import { clavesConsulta, useBuscarDia } from './usePlanes';

const NADA: readonly string[] = [];

/** Un día guiado: no se abre un capítulo, se abre el día. */
export interface DiaPorAbrir {
  readonly numero: number;
  readonly titulo: string;
  readonly minutos: number;
}

export interface PorDondeVan {
  /**
   * Por la clave de la lectura (`claveDeDia`). La que no está se abre en el plan: no es solo abrir
   * la Biblia, o ya no queda ningún capítulo.
   *
   * Mientras no se sabe qué hay marcado se da por empezar: peor sería no poder abrir nada.
   */
  readonly porDondeVan: ReadonlyMap<string, PorDondeVa>;
  /** El de ahora de cada plan guiado, por la misma clave. */
  readonly guiados: ReadonlyMap<string, DiaPorAbrir>;
  /** Todavía no se ha mirado qué hay marcado. */
  readonly porSaber: boolean;
}

export function usePorDondeVan(planes: readonly PlanConRecorrido[] | undefined): PorDondeVan {
  const { usuarioId } = useSincronizacion();
  const { buscar } = useBuscarDia();

  const lecturas = useMemo(
    () =>
      (planes ?? []).flatMap(({ inscripcion: { id, estado }, dias, recorrido: { actual } }) => {
        const dia = estado === 'active' ? dias.find(({ numero }) => numero === actual) : undefined;
        return dia === undefined ? [] : [{ clave: claveDeDia(id, dia.numero), dia }];
      }),
    [planes],
  );
  const claves = lecturas.map(({ clave }) => clave);
  const { data, isPending } = useQuery({
    queryKey: clavesConsulta.deAhora(usuarioId, claves),
    queryFn: async () =>
      new Map(
        await Promise.all(
          claves.map(async (clave) => [clave, (await buscar(clave))?.hechos ?? NADA] as const),
        ),
      ),
    enabled: claves.length > 0,
    // Al terminar una lectura toca otra: mientras se mira, no es como no saber nada.
    placeholderData: keepPreviousData,
  });

  const porDondeVan = useMemo(
    () =>
      new Map(
        lecturas.flatMap(({ clave, dia }) => {
          const va = porDondeVa(dia, data?.get(clave) ?? NADA);
          // Leídos todos sus capítulos, lo que queda es darla por leída, y eso se hace en ella.
          return va === null || va.acabada ? [] : [[clave, va] as const];
        }),
      ),
    [lecturas, data],
  );
  const guiados = useMemo(
    () =>
      new Map(
        (planes ?? []).flatMap(({ inscripcion: { id, estado }, plan, dias, recorrido }) => {
          const dia = dias.find(({ numero }) => numero === recorrido.actual);
          if (estado !== 'active' || plan.guia === undefined || dia === undefined) return [];
          const { numero, titulo } = dia;
          return [
            [claveDeDia(id, numero), { numero, titulo, minutos: plan.guia.minutos }] as const,
          ];
        }),
      ),
    [planes],
  );
  return { porDondeVan, guiados, porSaber: claves.length > 0 && isPending };
}
