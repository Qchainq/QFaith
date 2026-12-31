// Una forma de pagarlas, con las cifras de la persona: cuándo se acabaría, cuánto se iría en
// intereses y en qué orden.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Boton } from '@shared/components/Boton';
import { Insignia } from '@shared/components/Insignia';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import type { Moneda } from '@shared/i18n/dinero';
import { useTema } from '@shared/theme/ProveedorTema';

import { useCuantoDura } from '../../hooks/useCuantoDura';
import { useDinero } from '../../hooks/useDinero';
import { useMesDelFin } from '../../hooks/useMesDelFin';
import type { MetodoDePago } from '../../models/finanzas';
import { aOjo } from '../../use-cases/porMoneda';
import type { Simulacion } from '../../use-cases/planDeDeudas';

export interface PropsUnMetodo {
  readonly cual: 'comoAhora' | 'juntas' | MetodoDePago;
  readonly va: Simulacion;
  readonly moneda: Moneda;
  /** A quién se le debe cada una. */
  readonly nombres: ReadonlyMap<string, string>;
  /** Sin él, es solo para comparar. */
  readonly elegir?: {
    readonly elegido: boolean;
    readonly trabajando: boolean;
    readonly alElegir: () => void;
  };
}

export function UnMetodo({ cual, va, moneda, nombres, elegir }: PropsUnMetodo) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const { dinero } = useDinero();
  const cuantoDura = useCuantoDura();
  const elMes = useMesDelFin();

  return (
    <Superficie separacion="md" {...(elegir?.elegido === true ? { tinte: 'oliva' as const } : {})}>
      <View style={{ gap: espaciado.xs }}>
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: espaciado.sm,
          }}
        >
          <Texto nivel="subtitulo" serif accessibilityRole="header" style={{ flexShrink: 1 }}>
            {t(`finanzas.deudas.plan.${cual}.nombre`)}
          </Texto>
          {elegir?.elegido === true ? (
            <Insignia texto={t('finanzas.deudas.plan.elTuyo')} tinte="oliva" />
          ) : null}
        </View>
        <Texto nivel="nota" tono="secundario">
          {t(`finanzas.deudas.plan.${cual}.detalle`)}
        </Texto>
      </View>

      <View style={{ gap: espaciado.xs }}>
        <Texto nivel="boton">
          {va.meses === null
            ? t('finanzas.deudas.plan.noSeAcaba')
            : t('finanzas.deudas.plan.seAcaba', {
                mes: elMes(va.meses),
                tiempo: cuantoDura(va.meses),
              })}
        </Texto>
        {va.meses === null ? null : (
          <Texto>
            {va.intereses === 0
              ? t('finanzas.deudas.plan.sinIntereses')
              : t('finanzas.deudas.plan.intereses', { valor: dinero(aOjo(va.intereses), moneda) })}
          </Texto>
        )}
      </View>

      {va.orden.length < 2 ? null : (
        <View style={{ gap: espaciado.xs }}>
          <Texto nivel="etiqueta" tono="secundario">
            {t('finanzas.deudas.plan.orden')}
          </Texto>
          {va.orden.map((una, i) => (
            <Texto key={una.id} nivel="nota">
              {t('finanzas.deudas.plan.enElOrden', {
                puesto: i + 1,
                nombre: nombres.get(una.id) ?? '',
                mes: elMes(una.mes),
              })}
            </Texto>
          ))}
        </View>
      )}

      {elegir === undefined || elegir.elegido ? null : (
        <Boton
          variante="secundario"
          etiqueta={t(`finanzas.deudas.plan.${cual}.elegir`)}
          cargando={elegir.trabajando}
          onPress={elegir.alElegir}
        />
      )}
    </Superficie>
  );
}
