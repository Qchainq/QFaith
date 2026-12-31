// Lo que se ha movido de una deuda o de un ahorro. Los últimos; los demás, en su lista.
import { useTranslation } from 'react-i18next';

import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Seccion } from '@shared/components/Seccion';
import { Texto } from '@shared/components/Texto';
import { fechaBreve } from '@shared/i18n/fechas';

import type { FiltroDeMovimientos } from '../../models/vistas';
import { useEnFinanzas } from '../../services/contextoFinanzas';
import { FilaDeMovimiento } from '../FilaDeMovimiento';

const A_LA_VISTA = 5;

export interface PropsLosMovimientos {
  /** Ya traducidos. */
  readonly titulo: string;
  readonly siNoHay: string;
  readonly de: Pick<FiltroDeMovimientos, 'deudaId'> | Pick<FiltroDeMovimientos, 'ahorroId'>;
}

export function LosMovimientos({ titulo, siNoHay, de }: PropsLosMovimientos) {
  const { t, i18n } = useTranslation();
  const { finanzas, hoy, ir } = useEnFinanzas();
  const suyos = finanzas.movimientos.filter((uno) =>
    'deudaId' in de ? uno.deudaId === de.deudaId : 'ahorroId' in de && uno.ahorroId === de.ahorroId,
  );
  return (
    <Seccion titulo={titulo}>
      {suyos.length === 0 ? (
        <Texto tono="secundario">{siNoHay}</Texto>
      ) : (
        <GrupoFilas>
          {suyos.slice(0, A_LA_VISTA).map((uno) => (
            <FilaDeMovimiento
              key={uno.id}
              movimiento={uno}
              dia={fechaBreve(uno.dia, i18n.language, hoy)}
            />
          ))}
          {suyos.length <= A_LA_VISTA ? null : (
            <Fila
              titulo={t('finanzas.pagos.uno.verTodos', { count: suyos.length })}
              alPulsar={() => ir({ nombre: 'movimientos', filtro: de })}
            />
          )}
        </GrupoFilas>
      )}
    </Seccion>
  );
}
