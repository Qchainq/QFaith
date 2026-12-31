// Planes que se pueden mirar, uno por línea: de qué va, cuánto lleva y si ya se conoce.
import { useTranslation } from 'react-i18next';

import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';

import { fichaEnFrase, tituloDePlan } from '../../models/nombreDeLectura';
import type { Plan } from '../../models/plan';
import { aspectoDePlan } from '../aspectoDePlanes';

/** Qué se ha hecho ya con un plan: se está siguiendo, o se terminó alguna vez. */
export type YaConocido = 'sigue' | 'termino';

export interface PropsFilasDePlanes {
  readonly planes: readonly Plan[];
  /** Por `Plan.id`. El que no está no se ha empezado. */
  readonly conocidos: ReadonlyMap<string, YaConocido>;
  readonly alAbrir: (planId: string) => void;
}

export function FilasDePlanes({ planes, conocidos, alAbrir }: PropsFilasDePlanes) {
  const { t } = useTranslation();
  return (
    <GrupoFilas>
      {planes.map((plan) => {
        const conocido = conocidos.get(plan.id);
        return (
          <Fila
            key={plan.id}
            {...aspectoDePlan(plan)}
            titulo={tituloDePlan(plan.titulo)}
            detalle={[
              ...(conocido === undefined ? [] : [t(`planes.descubrir.${conocido}`)]),
              fichaEnFrase(t, plan),
            ].join(' · ')}
            alPulsar={() => alAbrir(plan.id)}
          />
        );
      })}
    </GrupoFilas>
  );
}
