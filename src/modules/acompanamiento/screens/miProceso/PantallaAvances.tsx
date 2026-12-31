// Todos los avances propios con una persona. Pantalla pura.
import { useTranslation } from 'react-i18next';

import { Desplazable } from '@shared/components/Desplazable';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { PantallaBase } from '@shared/components/PantallaBase';

import { FilaDeAvance } from '../../components/miProceso/FilaDeAvance';
import type { ContenidoMio } from '../../models/registros';
import { misAvances } from '../../use-cases/participar';

export function PantallaAvances({
  mio,
  quien,
  hoy,
  alAbrir,
  alVolver,
}: {
  readonly mio: Pick<ContenidoMio, 'avances' | 'enPausa'>;
  readonly quien: string;
  readonly hoy: string;
  readonly alAbrir: (id: string) => void;
  readonly alVolver: () => void;
}) {
  const { t } = useTranslation();
  return (
    <PantallaBase titulo={t('miProceso.avances.titulo')} alVolver={alVolver}>
      <Desplazable>
        <GrupoFilas>
          {misAvances(mio.avances).map((avance) => (
            <FilaDeAvance
              key={avance.id}
              avance={avance}
              quien={quien}
              enPausa={mio.enPausa}
              hoy={hoy}
              alPulsar={() => alAbrir(avance.id)}
            />
          ))}
        </GrupoFilas>
      </Desplazable>
    </PantallaBase>
  );
}
