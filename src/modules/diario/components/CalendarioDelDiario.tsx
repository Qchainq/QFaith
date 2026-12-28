// Qué días hay algo escrito, y verlos.
import { useTranslation } from 'react-i18next';

import { Calendario } from '@shared/components/Calendario';
import { Desplazable } from '@shared/components/Desplazable';
import { Texto } from '@shared/components/Texto';
import { EL_PRIMER_DIA } from '@shared/i18n/calendario';

import { useDiasEscritos } from '../hooks/useDiario';
import { fechaDeHoy } from '../models/entradaDiario';

export interface PropsCalendarioDelDiario {
  readonly elegido: string | null;
  readonly alElegir: (dia: string) => void;
}

export function CalendarioDelDiario({ elegido, alElegir }: PropsCalendarioDelDiario) {
  const { t } = useTranslation();
  const dias = useDiasEscritos().data ?? [];
  const hoy = fechaDeHoy();
  // Escrito en otro huso horario, puede ser de un día al que aquí aún no se ha llegado.
  const ultimo = dias.at(-1) ?? hoy;
  return (
    <Desplazable>
      <Texto nivel="nota" tono="secundario">
        {t('diario.calendario.ayuda')}
      </Texto>
      <Calendario
        elegidos={elegido === null ? [] : [elegido]}
        empezarEn={elegido ?? hoy}
        hoy={hoy}
        desde={EL_PRIMER_DIA}
        hasta={ultimo > hoy ? ultimo : hoy}
        marcados={{ dias, decir: (cual) => t('diario.calendario.conAlgo', { cual }) }}
        alElegir={alElegir}
      />
    </Desplazable>
  );
}
