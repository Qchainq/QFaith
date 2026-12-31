// Lo primero que se ve de un ahorro: cuánto lleva, y qué haría falta para llegar.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { BarraDeProgreso } from '@shared/components/BarraDeProgreso';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useFechaLegible } from '@shared/i18n/useFechaLegible';
import { useTema } from '@shared/theme/ProveedorTema';

import { useDinero } from '../../hooks/useDinero';
import type { Ahorro } from '../../models/finanzas';
import type { ComoVaUnAhorro } from '../../use-cases/ahorros';
import { aPorCiento } from '../../use-cases/porMoneda';
import { Cifra } from '../Cifra';
import { ParaLlegar } from './ParaLlegar';

export interface PropsComoVaElAhorro {
  readonly ahorro: Ahorro;
  readonly va: ComoVaUnAhorro;
}

export function ComoVaElAhorro({ ahorro, va }: PropsComoVaElAhorro) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const { dinero } = useDinero();
  const fecha = useFechaLegible();
  const { moneda, objetivo, nombre, cerrado } = ahorro;
  const { apartado, falta, parte, cumplido } = va;
  return (
    <Superficie relleno="lg" separacion="md">
      <View>
        <Texto nivel="nota" tono="secundario">
          {t('finanzas.ahorros.uno.llevas')}
        </Texto>
        <Cifra valor={apartado} moneda={moneda} nivel="tituloPrincipal" serif />
        {objetivo === null ? null : (
          <Texto nivel="nota" tono="secundario">
            {ahorro.fecha === null
              ? t('finanzas.ahorros.uno.deCuanto', { total: dinero(objetivo, moneda) })
              : t('finanzas.ahorros.uno.deCuantoPara', {
                  total: dinero(objetivo, moneda),
                  fecha: fecha(ahorro.fecha),
                })}
          </Texto>
        )}
      </View>
      {parte === null || falta === null ? null : (
        <View style={{ gap: espaciado.sm }}>
          <BarraDeProgreso etiqueta={t('finanzas.ahorros.uno.avance', { nombre })} parte={parte} />
          <Texto nivel="nota" tono="secundario" accessibilityLiveRegion="polite">
            {cumplido
              ? t('finanzas.ahorros.fila.cumplido')
              : t('finanzas.ahorros.uno.falta', {
                  por: aPorCiento(parte),
                  valor: dinero(falta, moneda),
                })}
          </Texto>
        </View>
      )}
      {cerrado ? null : <ParaLlegar de={ahorro} va={va} escribir={dinero} />}
    </Superficie>
  );
}
