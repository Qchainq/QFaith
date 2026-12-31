// De qué mes es lo que sigue, y cuánto entró y salió en él.
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Texto } from '@shared/components/Texto';
import { escrituraDelCalendario } from '@shared/i18n/calendario';
import { useTema } from '@shared/theme/ProveedorTema';

import { useDinero } from '../../hooks/useDinero';
import { mesDeClave } from '../../use-cases/periodo';
import type { TotalDelMes } from '../../use-cases/verMovimientos';

export interface PropsEncabezadoDeMes {
  /** `AAAA-MM`. */
  readonly mes: string;
  readonly totales: readonly TotalDelMes[];
}

export function EncabezadoDeMes({ mes, totales }: PropsEncabezadoDeMes) {
  const { t, i18n } = useTranslation();
  const { espaciado } = useTema();
  const { dinero } = useDinero();
  const escribir = useMemo(() => escrituraDelCalendario(i18n.language), [i18n.language]);
  return (
    <View style={{ paddingTop: espaciado.sm }}>
      <Texto nivel="tituloSecundario" serif accessibilityRole="header">
        {escribir.mes(mesDeClave(mes))}
      </Texto>
      {totales.map(({ moneda, entra, sale }) => (
        <Texto key={moneda} nivel="nota" tono="secundario">
          {[
            ...(entra === 0
              ? []
              : [t('finanzas.movimientos.lista.entro', { cuanto: dinero(entra, moneda) })]),
            ...(sale === 0
              ? []
              : [t('finanzas.movimientos.lista.salio', { cuanto: dinero(sale, moneda) })]),
          ].join(' · ')}
        </Texto>
      ))}
    </View>
  );
}
