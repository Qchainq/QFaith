// Que la pantalla no se apague ni se bloquee mientras se lee. Está con el tamaño de la letra,
// y donde se lee un bosquejo al predicar.
import { useTranslation } from 'react-i18next';

import { Interruptor } from '@shared/components/Interruptor';
import { useSinApagarse } from '@shared/services/seguridad/lectura';

export function SinApagarse() {
  const { t } = useTranslation();
  const [puesto, elegir] = useSinApagarse();
  return (
    <Interruptor
      etiqueta={t('biblia.letra.sinApagarse')}
      explicacion={t('biblia.letra.sinApagarseAyuda')}
      valor={puesto}
      alCambiar={elegir}
    />
  );
}
