// Lo que no se puede abrir en este teléfono no está en las cuentas, y las cifras se quedan cortas.
import { useTranslation } from 'react-i18next';

import { Aviso } from '@shared/components/Aviso';

import { useEnFinanzas } from '../../services/contextoFinanzas';

export function Ilegibles() {
  const { t } = useTranslation();
  const { ilegibles } = useEnFinanzas();
  return ilegibles === 0 ? null : (
    <Aviso texto={t('finanzas.pagos.ilegibles', { count: ilegibles })} />
  );
}
