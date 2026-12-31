// Para qué quiere que le ayude Inicio. Se pregunta una sola vez, se puede no contestar, y ocupa lo
// justo: quien lo quiera ver con calma lo tiene en «Mi Inicio».
import { useTranslation } from 'react-i18next';

import { EXPERIENCIAS, type Experiencia } from '@modules/agenda/models/organizacion';
import { Ficha } from '@shared/components/Ficha';
import { PreguntaConFichas } from '@shared/components/PreguntaConFichas';

import { ASPECTO_DE_EXPERIENCIA } from './aspectoDeModulos';

export interface PropsElegirExperiencia {
  readonly alElegir: (experiencia: Experiencia) => void;
  /** Que siga como está. */
  readonly alDejarlo: () => void;
}

export function ElegirExperiencia({ alElegir, alDejarlo }: PropsElegirExperiencia) {
  const { t } = useTranslation();
  return (
    <PreguntaConFichas
      titulo={t('miInicio.pregunta.titulo')}
      detalle={t('miInicio.pregunta.detalle')}
      dejarla={{ nombre: t('miInicio.pregunta.dejarlo'), alPulsar: alDejarlo }}
    >
      {EXPERIENCIAS.map((experiencia) => (
        <Ficha
          key={experiencia}
          accion
          {...ASPECTO_DE_EXPERIENCIA[experiencia]}
          etiqueta={t(`miInicio.experiencias.${experiencia}.corto`)}
          nombre={`${t(`miInicio.experiencias.${experiencia}.nombre`)}. ${t(
            `miInicio.experiencias.${experiencia}.breve`,
          )}`}
          alPulsar={() => alElegir(experiencia)}
        />
      ))}
    </PreguntaConFichas>
  );
}
