// Lo que entró al lado de lo que salió, de los últimos meses. Tocar uno es mirar ese.
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { escrituraDelCalendario } from '@shared/i18n/calendario';
import type { Moneda } from '@shared/i18n/dinero';

import { useDinero } from '../../hooks/useDinero';
import { useEnFinanzas } from '../../services/contextoFinanzas';
import { mesesHasta, ultimoALaVista } from '../../use-cases/informes';
import { mesDeClave, type Totales } from '../../use-cases/periodo';
import { ASPECTO_DE_TIPO } from '../aspecto';
import { ColumnasPorMes } from './ColumnasPorMes';

export interface PropsEntroYSalio {
  readonly mes: string;
  readonly moneda: Moneda;
  readonly totales: Totales;
  readonly alElegir: (mes: string) => void;
}

export function EntroYSalio({ mes, moneda, totales, alElegir }: PropsEntroYSalio) {
  const { t, i18n } = useTranslation();
  const { finanzas, libro, hoy, ir } = useEnFinanzas();
  const { dinero } = useDinero();
  const meses = useMemo(
    () => mesesHasta(finanzas, libro, ultimoALaVista(mes, hoy), moneda),
    [finanzas, libro, mes, hoy, moneda],
  );
  const { mes: escribir } = useMemo(() => escrituraDelCalendario(i18n.language), [i18n.language]);
  const { ingresos, gastos } = totales;
  const queda = ingresos - gastos;

  return (
    <Seccion titulo={t('finanzas.informes.entroYSalio.titulo')}>
      <Superficie>
        <ColumnasPorMes
          series={[
            { nombre: t('finanzas.informes.entroYSalio.entro'), tinte: 'oliva' },
            { nombre: t('finanzas.informes.entroYSalio.salio'), tinte: 'azul' },
          ]}
          meses={meses.map((uno) => ({
            mes: uno.mes,
            valores: [uno.ingresos, uno.gastos],
            paraOir: t('finanzas.informes.entroYSalio.paraOir', {
              mes: escribir(mesDeClave(uno.mes)),
              ingresos: dinero(uno.ingresos, moneda),
              gastos: dinero(uno.gastos, moneda),
            }),
          }))}
          moneda={moneda}
          elegido={mes}
          alElegir={alElegir}
        />
      </Superficie>
      {/* Las cifras del mes que se mira. Con el dibujo solo habría que calcularlas a ojo. */}
      <GrupoFilas>
        <Fila
          {...ASPECTO_DE_TIPO.ingreso}
          titulo={t('finanzas.informes.entroYSalio.entro')}
          valor={dinero(ingresos, moneda)}
          alPulsar={() => ir({ nombre: 'movimientos', filtro: { tipo: 'ingreso', mes } })}
        />
        <Fila
          {...ASPECTO_DE_TIPO.gasto}
          titulo={t('finanzas.informes.entroYSalio.salio')}
          valor={dinero(gastos, moneda)}
          alPulsar={() => ir({ nombre: 'movimientos', filtro: { mes } })}
        />
        <Fila
          icono="comparar"
          tinte="neutro"
          titulo={t(`finanzas.informes.entroYSalio.${queda < 0 ? 'faltaron' : 'quedaron'}`)}
          valor={dinero(Math.abs(queda), moneda)}
        />
      </GrupoFilas>
    </Seccion>
  );
}
