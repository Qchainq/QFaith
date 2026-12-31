// Las personas, en Inicio: pocas, y con una razón que se pueda leer con cualquiera al lado.
import { useTranslation } from 'react-i18next';

import { GrupoFilas } from '@shared/components/GrupoFilas';
import { useHoraLegible } from '@shared/i18n/useHoraLegible';

import type { EnInicio, LoQueSeDiceEnInicio } from '../use-cases/enInicio';
import { ES_LA_UNA } from './aspecto';
import { FilaDePersona } from './FilaDePersona';

export interface PropsPersonasEnInicio {
  readonly quienes: readonly EnInicio[];
  readonly alAbrir: (id: string) => void;
}

export function PersonasEnInicio({ quienes, alAbrir }: PropsPersonasEnInicio) {
  const { t } = useTranslation();
  const decir = useLoQueSeDiceEnInicio();
  return (
    <GrupoFilas>
      {quienes.map(({ persona: { id, nombre }, dice }) => (
        <FilaDePersona
          key={id}
          nombre={nombre}
          nombreParaLeer={t('inicio.personas.abrir', { nombre })}
          linea={decir(dice)}
          alAbrir={() => alAbrir(id)}
        />
      ))}
    </GrupoFilas>
  );
}

function useLoQueSeDiceEnInicio(): (dice: LoQueSeDiceEnInicio) => string {
  const { t } = useTranslation();
  const legible = useHoraLegible();
  return (dice) => {
    if (dice.que === 'escribirle') return t('inicio.personas.escribirle');
    if (dice.que === 'cumple') return t(`inicio.personas.cumple.${dice.dia}`);
    if (dice.hora === null) return t(`inicio.personas.seVen.${dice.dia}.sinHora`);
    const hora = legible(dice.hora);
    const como = ES_LA_UNA.test(hora) ? 'aLaUna' : 'aLas';
    return t(`inicio.personas.seVen.${dice.dia}.${como}`, { hora });
  };
}
