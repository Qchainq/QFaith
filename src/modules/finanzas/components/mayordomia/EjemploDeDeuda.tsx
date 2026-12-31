// La misma deuda pagada con dos cuotas: se entiende mejor que cualquier definición de interés.
//
// Son números inventados, y se dice. Por eso se ven aunque las cifras estén tapadas.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

import { useDinero } from '../../hooks/useDinero';
import { useEnFinanzas } from '../../services/contextoFinanzas';
import { mismaDeuda, TASA_DE_EJEMPLO } from '../../use-cases/ejemplos';

export function EjemploDeDeuda() {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const { aLaVista } = useDinero();
  const { moneda } = useEnFinanzas().finanzas.ajustes;
  const { debe, noBaja, maneras } = mismaDeuda(moneda);
  return (
    <Superficie tinte="marino" separacion="md">
      <Texto nivel="boton" accessibilityRole="header">
        {t('finanzas.mayordomia.ejemplo.titulo')}
      </Texto>
      <Texto>
        {t('finanzas.mayordomia.ejemplo.intro', {
          debe: aLaVista(debe, moneda),
          tasa: TASA_DE_EJEMPLO,
        })}
      </Texto>
      {maneras.map(({ cuota, meses, intereses }) => (
        <View key={cuota} accessible style={{ gap: espaciado.xs }}>
          <Texto nivel="boton">
            {t('finanzas.mayordomia.ejemplo.manera', { cuota: aLaVista(cuota, moneda) })}
          </Texto>
          <Texto>
            {t('finanzas.mayordomia.ejemplo.resultado', {
              meses,
              intereses: aLaVista(intereses, moneda),
            })}
          </Texto>
        </View>
      ))}
      <Texto>{t('finanzas.mayordomia.ejemplo.noBaja', { cuota: aLaVista(noBaja, moneda) })}</Texto>
      <Texto nivel="nota" tono="secundario">
        {t('finanzas.mayordomia.ejemplo.nota')}
      </Texto>
    </Superficie>
  );
}
