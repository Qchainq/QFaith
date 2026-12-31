// Lo gastado en los últimos meses, y lo que se pensaba gastar en cada uno.
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { escrituraDelCalendario } from '@shared/i18n/calendario';

import { useDinero } from '../../hooks/useDinero';
import { useEnFinanzas } from '../../services/contextoFinanzas';
import { MESES_A_LA_VISTA, ultimoALaVista } from '../../use-cases/informes';
import {
  gastoMedio,
  mesDeClave,
  periodoDeMes,
  totalesDe,
  ultimosMeses,
} from '../../use-cases/periodo';
import { presupuestoDelMes } from '../../use-cases/presupuesto';
import { ColumnasPorMes, type ColumnaDeMes } from '../informes/ColumnasPorMes';

export interface PropsLosMesesDeAntes {
  readonly mes: string;
  readonly alElegir: (mes: string) => void;
}

export function LosMesesDeAntes({ mes, alElegir }: PropsLosMesesDeAntes) {
  const { t, i18n } = useTranslation();
  const { finanzas, libro, hoy } = useEnFinanzas();
  const { dinero } = useDinero();
  const { moneda } = finanzas.ajustes;

  const { cada, medio } = useMemo(
    () => ({
      cada: ultimosMeses(ultimoALaVista(mes, hoy), MESES_A_LA_VISTA).map((uno) => {
        const suyo = presupuestoDelMes(finanzas, libro, uno);
        const gastado =
          suyo?.gastado ??
          [...totalesDe(finanzas, libro, periodoDeMes(uno), moneda).delMes.values()].reduce(
            (total, cuanto) => total + cuanto,
            0,
          );
        return { mes: uno, gastado, presupuestado: suyo?.presupuestado ?? null };
      }),
      medio: gastoMedio(finanzas, libro, hoy, moneda),
    }),
    [finanzas, libro, hoy, mes, moneda],
  );
  // Con uno solo no hay nada que comparar.
  if (cada.filter(({ gastado }) => gastado > 0).length < 2) return null;

  const escribir = escrituraDelCalendario(i18n.language);
  const columnas = cada.map(({ mes: uno, gastado, presupuestado }): ColumnaDeMes => ({
    mes: uno,
    valores: [gastado],
    raya: presupuestado,
    paraOir: t(
      presupuestado === null
        ? 'finanzas.presupuesto.meses.gastado'
        : 'finanzas.presupuesto.meses.gastadoDe',
      {
        mes: escribir.mes(mesDeClave(uno)),
        gastado: dinero(gastado, moneda),
        ...(presupuestado === null ? {} : { total: dinero(presupuestado, moneda) }),
      },
    ),
  }));
  return (
    <Seccion titulo={t('finanzas.presupuesto.meses.titulo')}>
      <Superficie separacion="sm">
        <ColumnasPorMes
          meses={columnas}
          series={[{ nombre: t('finanzas.presupuesto.meses.loGastado'), tinte: 'azul' }]}
          {...(cada.some(({ presupuestado }) => presupuestado !== null)
            ? { nombreDeLaRaya: t('finanzas.presupuesto.meses.loPrevisto') }
            : {})}
          moneda={moneda}
          elegido={mes}
          alElegir={alElegir}
        />
        {/* Lo que dice la columna que se mira, con sus cifras a la vista. */}
        <Texto nivel="nota" tono="secundario">
          {columnas.find((una) => una.mes === mes)?.paraOir}
        </Texto>
        {medio.meses < 2 ? null : (
          <Texto nivel="nota" tono="secundario">
            {t('finanzas.presupuesto.meses.medio', {
              count: medio.meses,
              valor: dinero(medio.alMes, moneda),
            })}
          </Texto>
        )}
      </Superficie>
    </Seccion>
  );
}
