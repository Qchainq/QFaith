// De qué hábito, plan o predicación puede ser una meta: los suyos, y solo los que siguen en
// marcha. Nadie se propone terminar lo que ya terminó.
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { useHabitos } from '@modules/habitos/hooks/useHabitos';
import { estaTerminado } from '@modules/habitos/use-cases/habitosDeHoy';
import { usePlanesConRecorrido } from '@modules/planes/hooks/usePlanes';
import { usePredicaciones } from '@modules/predicaciones/hooks/usePredicaciones';
import { repartir } from '@modules/predicaciones/use-cases/gestionPredicaciones';
import { cargaFallida, type CargaFallida } from '@shared/errores/fallos';
import { diaDe } from '@shared/i18n/fechas';
import { useFechaLegible } from '@shared/i18n/useFechaLegible';

import type { ClaseDeMeta } from '../models/meta';

/** Las que son de algo que ya está en otro módulo. */
export type ClaseConOrigen = Extract<ClaseDeMeta, 'habito' | 'plan' | 'predicacion'>;

export interface OpcionDeOrigen {
  readonly id: string;
  readonly titulo: string;
  readonly detalle?: string;
  /** Las lecturas de un plan, o los pasos de una predicación. */
  readonly cuantos?: number;
}

export interface LoQueSeElige {
  /** `null` mientras no se sabe. */
  readonly opciones: readonly OpcionDeOrigen[] | null;
  readonly sinCargar: CargaFallida | null;
}

export function useLoQueSeElige(ahora: Date): Readonly<Record<ClaseConOrigen, LoQueSeElige>> {
  const { t } = useTranslation();
  const legible = useFechaLegible();
  const hoy = diaDe(ahora.toISOString());
  const habitos = useHabitos();
  const planes = usePlanesConRecorrido(hoy);
  const predicaciones = usePredicaciones();

  const losHabitos = useMemo(
    () =>
      habitos.data?.habitos
        .filter((habito) => habito.activo && !estaTerminado(habito, hoy))
        .map(({ id, titulo }) => ({ id, titulo })) ?? null,
    [habitos.data, hoy],
  );
  const losPlanes = useMemo(
    () =>
      planes.datos
        ?.filter(({ inscripcion }) => inscripcion.estado === 'active')
        .map(({ inscripcion, plan }) => ({
          id: inscripcion.id,
          titulo: plan.titulo,
          detalle: t('metas.escribir.lecturas', { count: plan.dias }),
          cuantos: plan.dias,
        })) ?? null,
    [planes.datos, t],
  );
  const lasPredicaciones = useMemo(() => {
    if (predicaciones.data === undefined) return null;
    const { vienen, sinFecha } = repartir(predicaciones.data.todos, ahora);
    return [...vienen, ...sinFecha].map(({ id, titulo, fecha, pasos }) => ({
      id,
      titulo,
      ...(fecha === null ? {} : { detalle: t('metas.paraEl', { dia: legible(fecha) }) }),
      cuantos: pasos.length,
    }));
  }, [predicaciones.data, ahora, legible, t]);

  return {
    habito: { opciones: losHabitos, sinCargar: cargaFallida(habitos) },
    plan: { opciones: losPlanes, sinCargar: planes.sinCargar },
    predicacion: { opciones: lasPredicaciones, sinCargar: cargaFallida(predicaciones) },
  };
}
