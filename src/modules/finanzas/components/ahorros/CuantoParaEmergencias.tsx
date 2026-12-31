// De cuánto podría ser el fondo de emergencia, con lo que la persona gasta en un mes.
//
// Se dice de dónde sale la cifra, y se puede cambiar. Lo de tres a seis meses es lo que se suele
// oír, y así se cuenta: quien puede juntar uno ya tiene algo que antes no tenía.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import type { Moneda } from '@shared/i18n/dinero';

import { useDinero } from '../../hooks/useDinero';
import { useEnFinanzas } from '../../services/contextoFinanzas';
import { fondoPara, MESES_DE_EMERGENCIA } from '../../use-cases/formularioDeAhorro';
import { gastoMedio } from '../../use-cases/periodo';
import { aOjo } from '../../use-cases/porMoneda';
import { CampoDinero } from '../CampoDinero';

export interface PropsCuantoParaEmergencias {
  readonly moneda: Moneda;
  readonly objetivo: number | null;
  readonly alElegir: (objetivo: number) => void;
}

export function CuantoParaEmergencias({ moneda, objetivo, alElegir }: PropsCuantoParaEmergencias) {
  const { t } = useTranslation();
  const { finanzas, libro, hoy } = useEnFinanzas();
  const { aLaVista } = useDinero();
  const [{ alMes: apuntado, meses }] = useState(() => gastoMedio(finanzas, libro, hoy, moneda));
  const [alMes, setAlMes] = useState<number | null>(apuntado === 0 ? null : aOjo(apuntado));
  return (
    <Superficie separacion="md">
      <Texto nivel="boton" accessibilityRole="header">
        {t('finanzas.ahorros.emergencia.titulo')}
      </Texto>
      <CampoDinero
        etiqueta={t('finanzas.ahorros.emergencia.alMes')}
        ayuda={
          apuntado === 0
            ? t('finanzas.ahorros.emergencia.aOjo')
            : t('finanzas.ahorros.emergencia.deDondeSale', { count: meses })
        }
        valor={alMes}
        moneda={moneda}
        alCambiar={setAlMes}
      />
      {alMes === null || alMes === 0 ? null : (
        <GrupoFilas>
          {MESES_DE_EMERGENCIA.map((cuantos) => {
            const fondo = fondoPara(alMes, cuantos);
            return (
              <Fila
                key={cuantos}
                titulo={t('finanzas.ahorros.emergencia.meses', { count: cuantos })}
                valor={aLaVista(fondo, moneda)}
                elegida={objetivo === fondo}
                alPulsar={() => alElegir(fondo)}
              />
            );
          })}
        </GrupoFilas>
      )}
      <Texto nivel="nota" tono="secundario">
        {t('finanzas.ahorros.emergencia.referencia')}
      </Texto>
    </Superficie>
  );
}
