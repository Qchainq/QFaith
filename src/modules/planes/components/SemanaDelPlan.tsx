// Los siete días de esta semana: lo que se ha leído y lo que toca.
//
// Un día que pasó sin leer no sale: no hay nada que decir de él (invariante 12).
import { useTranslation } from 'react-i18next';

import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Seccion } from '@shared/components/Seccion';
import { diaDeLaSemanaDe, inicioDeLaSemana, moverDia } from '@shared/i18n/calendario';

import { useFrasesDelPlan } from '../hooks/useFrasesDelPlan';
import type { PlanPorDentro } from '../hooks/usePlanes';
import { nombreDeLectura } from '../models/nombreDeLectura';
import { semanaDesde } from '../use-cases/recorrido';
import { FilaDeLectura } from './FilaDeLectura';

export interface PropsSemanaDelPlan {
  readonly plan: PlanPorDentro;
  readonly hoy: string;
  readonly alAbrir: (numero: number) => void;
}

/** El primer día de la semana en la que se está, según empiece en ese idioma. */
const comienzoDeLaSemana = (hoy: string, idioma: string): string =>
  moverDia(hoy, -((diaDeLaSemanaDe(hoy) - inicioDeLaSemana(idioma) + 7) % 7));

export function SemanaDelPlan({ plan, hoy, alAbrir }: PropsSemanaDelPlan) {
  const { t, i18n } = useTranslation();
  const idioma = i18n.language;
  const frases = useFrasesDelPlan(hoy);
  const { inscripcion, dias, recorrido } = plan;
  const porNumero = new Map(dias.map((dia) => [dia.numero, dia]));
  const filas = semanaDesde(recorrido, comienzoDeLaSemana(hoy, idioma)).flatMap(
    ({ dia, lecturas }) =>
      lecturas.flatMap(({ numero, leida }) => {
        const lectura = porNumero.get(numero);
        // En pausa no hay nada por delante: solo lo que se ha leído.
        if (lectura === undefined || (!leida && inscripcion.estado !== 'active')) return [];
        return (
          <FilaDeLectura
            key={numero}
            nombre={nombreDeLectura(t, idioma, lectura)}
            detalle={frases.enLista(dia)}
            leida={leida}
            alAbrir={() => alAbrir(numero)}
          />
        );
      }),
  );
  if (filas.length === 0) return null;
  return (
    <Seccion titulo={t('planes.propio.plan.semana')}>
      <GrupoFilas>{filas}</GrupoFilas>
    </Seccion>
  );
}
