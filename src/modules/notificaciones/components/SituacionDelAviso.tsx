// Por qué un aviso no va a sonar, y el botón que lo arregla. Pieza pura.
import { useTranslation } from 'react-i18next';

import { Boton } from '@shared/components/Boton';
import { Texto } from '@shared/components/Texto';
import { useHoraLegible } from '@shared/i18n/useHoraLegible';

import type { SituacionDeAviso } from '../hooks/useRecordatorios';
import type { AvisosDelFormulario } from './SeccionRecordatorio';

export interface PropsSituacionDelAviso {
  readonly situacion: SituacionDeAviso | null;
  readonly avisos: AvisosDelFormulario;
}

export function SituacionDelAviso({ situacion, avisos }: PropsSituacionDelAviso) {
  const { t } = useTranslation();
  const hora = useHoraLegible();
  return (
    <>
      {situacion === null ? null : (
        <Texto nivel="nota" tono="secundario" accessibilityLiveRegion="polite">
          {situacion === 'limite'
            ? t('recordatorio.situacion.limite', { count: avisos.maximo })
            : t(`recordatorio.situacion.${situacion}`, {
                desde: hora(avisos.silencio.desde),
                hasta: hora(avisos.silencio.hasta),
              })}
        </Texto>
      )}

      {situacion === 'apagados' ? (
        <Boton
          variante="secundario"
          etiqueta={t('recordatorio.encender')}
          onPress={avisos.alEncender}
        />
      ) : null}
      {avisos.error === null ? null : (
        <Texto nivel="nota" tono="error" accessibilityLiveRegion="polite">
          {t(avisos.error)}
        </Texto>
      )}
      {situacion === 'denegado' ? (
        <Boton
          variante="secundario"
          etiqueta={t('recordatorio.abrirAjustes')}
          onPress={avisos.alAbrirAjustes}
        />
      ) : null}
    </>
  );
}
