// El versículo del día, para abrir su capítulo al tocarlo.
import { useTranslation } from 'react-i18next';

import { PunteoDorado } from '@shared/components/PunteoDorado';
import { TarjetaPulsable } from '@shared/components/TarjetaPulsable';
import { Texto } from '@shared/components/Texto';

import type { VersiculoDelDia } from '../hooks/useVersiculoDelDia';

export interface PropsTarjetaDelDia {
  readonly versiculo: Pick<VersiculoDelDia, 'texto' | 'cita' | 'atribucion'>;
  readonly alPulsar: () => void;
}

export function TarjetaDelDia({
  versiculo: { texto, cita, atribucion },
  alPulsar,
}: PropsTarjetaDelDia) {
  const { t } = useTranslation();
  return (
    <TarjetaPulsable
      etiqueta={t('biblia.delDia.leido', { texto, cita })}
      alPulsar={alPulsar}
      separacion="md"
    >
      <Texto nivel="etiqueta" tono="secundario">
        {t('biblia.delDia.titulo')}
      </Texto>
      <PunteoDorado>
        <Texto nivel="lectura" espiritual>
          {texto}
        </Texto>
      </PunteoDorado>
      <Texto nivel="nota" tono="secundario">
        {t('biblia.delDia.cita', { cita, traduccion: atribucion })}
      </Texto>
    </TarjetaPulsable>
  );
}
