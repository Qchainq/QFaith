// Cuánto sería un fondo de emergencia con lo que la persona gasta de verdad.
import { useTranslation } from 'react-i18next';

import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';

import { useDinero } from '../../hooks/useDinero';
import { useEnFinanzas } from '../../services/contextoFinanzas';
import { gastoMedio } from '../../use-cases/periodo';

export function CuentaDelFondo() {
  const { t } = useTranslation();
  const { dinero } = useDinero();
  const { finanzas, libro, hoy } = useEnFinanzas();
  const { moneda } = finanzas.ajustes;
  const { alMes } = gastoMedio(finanzas, libro, hoy, moneda);
  return (
    <Superficie tinte="oliva" separacion="sm">
      <Texto nivel="boton" accessibilityRole="header">
        {t('finanzas.mayordomia.fondo.titulo')}
      </Texto>
      {alMes === 0 ? (
        <Texto>{t('finanzas.mayordomia.fondo.sinDatos')}</Texto>
      ) : (
        <>
          <Texto>
            {t('finanzas.mayordomia.fondo.texto', {
              alMes: dinero(alMes, moneda),
              tres: dinero(alMes * 3, moneda),
              seis: dinero(alMes * 6, moneda),
            })}
          </Texto>
          <Texto nivel="nota" tono="secundario">
            {t('finanzas.mayordomia.fondo.nota')}
          </Texto>
        </>
      )}
    </Superficie>
  );
}
