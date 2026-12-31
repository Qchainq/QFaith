import { useTranslation } from 'react-i18next';

import { Desplazable } from '@shared/components/Desplazable';
import { PantallaBase } from '@shared/components/PantallaBase';

import { Derechos } from '../../components/Derechos';

export function PantallaDerechos({ alVolver }: { readonly alVolver: () => void }) {
  const { t } = useTranslation();
  return (
    <PantallaBase titulo={t('miProceso.derechos.titulo')} alVolver={alVolver}>
      <Desplazable separacion="lg">
        <Derechos />
      </Desplazable>
    </PantallaBase>
  );
}
