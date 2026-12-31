// Lo primero que se ve de una deuda: cuánto queda, y cuánto camino se lleva andado.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { BarraDeProgreso } from '@shared/components/BarraDeProgreso';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

import { useDinero } from '../../hooks/useDinero';
import type { Deuda } from '../../models/finanzas';
import type { ComoVaUnaDeuda } from '../../use-cases/comoVaLaDeuda';
import { aPorCiento } from '../../use-cases/porMoneda';
import { Cifra } from '../Cifra';

export function ComoVa({ deuda, va }: { readonly deuda: Deuda; readonly va: ComoVaUnaDeuda }) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const { dinero } = useDinero();
  const { saldo, deMas, parte, pagado, deCuanto, cupoLibre, cuotasPagadas, estado } = va;
  const { moneda, cupo, cuotas } = deuda;
  const usado = cupo === null || cupo === 0 ? null : Math.min(1, saldo / cupo);
  return (
    <Superficie relleno="lg" separacion="md">
      <View>
        <Texto nivel="nota" tono="secundario">
          {t('finanzas.deudas.una.queda')}
        </Texto>
        <Cifra valor={saldo} moneda={moneda} nivel="tituloPrincipal" serif />
        <Texto nivel="nota" tono="secundario" accessibilityLiveRegion="polite">
          {t(`finanzas.deudas.estado.${estado}`)}
        </Texto>
      </View>
      {/* «Has pagado 0» no dice nada: el avance sale cuando lo hay. */}
      {parte === null || (pagado === 0 && cuotas === null) ? null : (
        <View style={{ gap: espaciado.sm }}>
          {pagado === 0 ? null : (
            <>
              <BarraDeProgreso
                etiqueta={t('finanzas.deudas.una.avance', { nombre: deuda.acreedor })}
                parte={parte}
              />
              <Texto nivel="nota" tono="secundario">
                {t('finanzas.deudas.una.hasPagado', {
                  pagado: dinero(pagado, moneda),
                  total: dinero(deCuanto, moneda),
                  por: aPorCiento(parte),
                })}
              </Texto>
            </>
          )}
          {cuotas === null ? null : (
            <Texto nivel="nota" tono="secundario">
              {t('finanzas.deudas.una.cuotasPagadas', { count: cuotas, pagadas: cuotasPagadas })}
            </Texto>
          )}
        </View>
      )}
      {usado === null || cupoLibre === null || cupo === null ? null : (
        <View style={{ gap: espaciado.sm }}>
          <BarraDeProgreso
            etiqueta={t('finanzas.deudas.una.cupoUsado', { nombre: deuda.acreedor })}
            parte={usado}
          />
          <Texto nivel="nota" tono="secundario">
            {t('finanzas.deudas.una.cupo', {
              libre: dinero(cupoLibre, moneda),
              cupo: dinero(cupo, moneda),
            })}
          </Texto>
        </View>
      )}
      {deMas === 0 ? null : (
        <Texto nivel="nota" tono="secundario">
          {t('finanzas.deudas.una.deMas', { valor: dinero(deMas, moneda) })}
        </Texto>
      )}
    </Superficie>
  );
}
