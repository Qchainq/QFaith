// Acompañar bien.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { HojaHablarAhora } from '@modules/ayuda/components/HablarAhora';
import { PantallaBase } from '@shared/components/PantallaBase';

import { Guia } from '../../components/Guia';
import type { PropsVista } from '../vista';

export function VistaGuia({ alVolver }: Pick<PropsVista, 'alVolver'>) {
  const { t } = useTranslation();
  const [hablando, setHablando] = useState(false);
  return (
    <PantallaBase
      titulo={t('acompanamiento.guia.titulo')}
      descripcion={t('acompanamiento.guia.entrada')}
      cabeceraSeVa
      alVolver={alVolver}
      sinPestanas={hablando}
      pie={hablando ? <HojaHablarAhora alCerrar={() => setHablando(false)} /> : undefined}
    >
      <Guia alHablar={() => setHablando(true)} />
    </PantallaBase>
  );
}
