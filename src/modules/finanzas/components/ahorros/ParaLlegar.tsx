// Cuánto habría que apartar para llegar a su fecha, y cuándo se llegaría con lo que se aparta ahora.
// Vale igual para uno guardado que para uno que se está escribiendo.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Texto } from '@shared/components/Texto';
import { useFechaLegible } from '@shared/i18n/useFechaLegible';
import { useTema } from '@shared/theme/ProveedorTema';

import type { useDinero } from '../../hooks/useDinero';
import type { Ahorro } from '../../models/finanzas';
import type { ComoVaUnAhorro } from '../../use-cases/ahorros';

export interface PropsParaLlegar {
  readonly de: Pick<Ahorro, 'moneda' | 'fecha' | 'aporte' | 'cuando'>;
  readonly va: ComoVaUnAhorro;
  /** Lo que se está escribiendo se ve aunque las cifras estén tapadas. */
  readonly escribir: ReturnType<typeof useDinero>['dinero'];
}

export function ParaLlegar({ de, va, escribir }: PropsParaLlegar) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const enPalabras = useFechaLegible();
  const { moneda, fecha, aporte, cuando } = de;
  const { haceFalta, llega, pasoLaFecha } = va;
  const lineas = [
    pasoLaFecha ? t('finanzas.ahorros.uno.pasoLaFecha') : null,
    haceFalta === null || fecha === null
      ? null
      : aporte !== null && aporte >= haceFalta
        ? t('finanzas.ahorros.uno.alcanza', { fecha: enPalabras(fecha) })
        : t(
            cuando === null || cuando.repeticion === null
              ? 'finanzas.ahorros.uno.haceFaltaAlMes'
              : 'finanzas.ahorros.uno.haceFaltaCadaVez',
            { valor: escribir(haceFalta, moneda), fecha: enPalabras(fecha) },
          ),
    llega === null ? null : t('finanzas.ahorros.uno.llegarias', { fecha: enPalabras(llega) }),
  ].filter((una) => una !== null);
  return lineas.length === 0 ? null : (
    <View style={{ gap: espaciado.xs }} accessibilityLiveRegion="polite">
      {lineas.map((una) => (
        <Texto key={una} nivel="nota">
          {una}
        </Texto>
      ))}
    </View>
  );
}
