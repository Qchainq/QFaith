// Lo que se cuenta y va cifrado entero, sumado a lo que se cuenta por su fecha: lo de la
// agenda y lo apuntado en las metas.
import { useMemo } from 'react';

import { useApuntes } from '@modules/agenda/hooks/useAgenda';
import { useMetasGuardadas } from '@modules/metas/hooks/useMetasGuardadas';
import { loApuntadoEnMetas } from '@modules/metas/use-cases/loApuntado';
import type { ConsultaIntentada } from '@shared/errores/fallos';
import { diaDe } from '@shared/i18n/fechas';

import { entreDias, type Hecho } from '../models/progreso';
import { loHechoEnLaAgenda } from '../use-cases/loHechoEnLaAgenda';

export interface TodoLoHecho {
  /** Desde ese día hasta hoy, o `null` mientras falte algo por saber. */
  readonly hechos: readonly Hecho[] | null;
  /** De dónde sale lo que se ha sumado, para decir si no se ha podido leer. */
  readonly consultas: readonly ConsultaIntentada[];
}

/**
 * Inicio y Progreso cuentan con esto los dos: si uno mirara menos sitios que el otro, dirían
 * días distintos de la misma semana.
 *
 * Son las mismas consultas que ya usan la agenda y las metas, y no se lee nada dos veces.
 *
 * @param conFecha Lo de `repositorioProgreso`, o `undefined` si aún no ha llegado.
 */
export function useTodoLoHecho(
  conFecha: readonly Hecho[] | undefined,
  desde: string | null,
  ahora: Date,
): TodoLoHecho {
  const agenda = useApuntes();
  const metas = useMetasGuardadas();
  const apuntes = agenda.data?.apuntes;
  const todas = metas.data?.todos;
  const hechos = useMemo(() => {
    if (conFecha === undefined || apuntes === undefined || todas === undefined) return null;
    const hastaAhora = [...conFecha, ...loHechoEnLaAgenda(apuntes, desde, ahora)];
    return entreDias(
      [...hastaAhora, ...loApuntadoEnMetas(todas, hastaAhora)],
      desde,
      diaDe(ahora.toISOString()),
    );
  }, [conFecha, apuntes, todas, desde, ahora]);
  return { hechos, consultas: [agenda, metas] };
}
