// Lo que se explica antes de que el teléfono pregunte si puede avisar. Pieza pura.
import { useTranslation } from 'react-i18next';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';

export function PermitirAvisos({ alPermitir }: { readonly alPermitir: () => void }) {
  const { t } = useTranslation();
  return (
    <Aviso tinte="dorado" icono="notificaciones" texto={t('recordatorio.situacion.sinPreguntar')}>
      <Boton
        compacto
        variante="texto"
        color="dorado"
        etiqueta={t('recordatorio.permitir')}
        onPress={alPermitir}
      />
    </Aviso>
  );
}
