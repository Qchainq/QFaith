// «Así lo ve»: la hoja que recibe, tal cual. Pantalla pura.
import { useTranslation } from 'react-i18next';

import { Desplazable } from '@shared/components/Desplazable';
import { NotaPrivada } from '@shared/components/NotaPrivada';
import { PantallaBase } from '@shared/components/PantallaBase';

import type { HojaDeQuienAcompana } from '../../models/hojas';
import type { Comparto } from '../../models/registros';
import type { ComoLlega } from '../../use-cases/participar';
import { LoQueVeDeQuienAcompana, SiLeLlega } from '../LoQueSeVe';

export function AsiLoVe({
  nombre,
  hoja,
  comparto,
  hoy,
  sinAgenda,
  como,
  alVolver,
}: {
  readonly nombre: string;
  readonly hoja: HojaDeQuienAcompana;
  readonly comparto: Comparto;
  readonly hoy: string;
  readonly sinAgenda: boolean;
  readonly como: ComoLlega | null;
  readonly alVolver: () => void;
}) {
  const { t } = useTranslation();
  const porLlegar = t('acompanamiento.participar.dentro.porLlegar');
  return (
    <PantallaBase
      titulo={t('acompanamiento.participar.comparto.asiLoVe', { nombre })}
      alVolver={alVolver}
    >
      <Desplazable separacion="lg">
        <SiLeLlega
          como={sinAgenda ? null : como}
          textos={{
            porLlegar,
            porRetirar: porLlegar,
            sinClave: t('acompanamiento.participar.dentro.sinClave'),
          }}
        />
        <LoQueVeDeQuienAcompana hoja={hoja} comparto={comparto} hoy={hoy} sinAgenda={sinAgenda} />
        <NotaPrivada icono="ver" texto={t('acompanamiento.participar.asiLoVe.nadaMas')} />
      </Desplazable>
    </PantallaBase>
  );
}
