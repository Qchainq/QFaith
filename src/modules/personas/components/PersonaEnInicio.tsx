// Una persona, en Inicio, con una razón que se pueda leer con cualquiera al lado. Va en «Tu día
// en orden», con lo demás del día.
import { useTranslation } from 'react-i18next';

import { useHoraLegible } from '@shared/i18n/useHoraLegible';

import type { EnInicio, LoQueSeDiceEnInicio } from '../use-cases/enInicio';
import { ES_LA_UNA } from './aspecto';
import { FilaDePersona } from './FilaDePersona';

export interface PropsPersonaEnInicio {
  readonly quien: EnInicio;
  readonly alAbrir: (id: string) => void;
}

export function PersonaEnInicio({
  quien: {
    persona: { id, nombre },
    dice,
  },
  alAbrir,
}: PropsPersonaEnInicio) {
  const { t } = useTranslation();
  const decir = useLoQueSeDiceEnInicio();
  return (
    <FilaDePersona
      nombre={nombre}
      nombreParaLeer={t('inicio.personas.abrir', { nombre })}
      linea={decir(dice)}
      alAbrir={() => alAbrir(id)}
    />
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
