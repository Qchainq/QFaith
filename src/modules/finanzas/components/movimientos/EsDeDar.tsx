// Un gasto en «Iglesia» puede ser un diezmo o una ofrenda, y entonces se busca en Generosidad y no
// está. Se dice una vez, donde se elige, y se pasa con un toque. Si es el almuerzo del retiro, no
// hay nada que hacer: se queda donde está.
import { useTranslation } from 'react-i18next';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';

import type { FormularioMovimiento } from '../../use-cases/formularioMovimiento';

export interface PropsEsDeDar {
  readonly valores: Pick<FormularioMovimiento, 'tipo' | 'categoria'>;
  readonly alPasarlo: () => void;
}

export function EsDeDar({ valores: { tipo, categoria }, alPasarlo }: PropsEsDeDar) {
  const { t } = useTranslation();
  if (tipo !== 'gasto' || categoria !== 'iglesia') return null;
  return (
    <Aviso icono="servicio" tinte="arcilla" texto={t('finanzas.movimientos.escribir.esDeDar')}>
      <Boton
        compacto
        variante="secundario"
        etiqueta={t('finanzas.movimientos.escribir.aGenerosidad')}
        onPress={alPasarlo}
      />
    </Aviso>
  );
}
