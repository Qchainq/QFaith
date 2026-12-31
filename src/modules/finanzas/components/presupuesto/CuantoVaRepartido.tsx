// Lo que suma lo que se está escribiendo, al lado de lo que se espera recibir.
//
// Se queda a la vista mientras se escribe: es lo que se mira al decidir una cifra. No bloquea nada,
// tampoco si se pasa. Puede haber ahorros de los que tirar, y quien lo sabe es la persona.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Texto } from '@shared/components/Texto';
import type { Moneda } from '@shared/i18n/dinero';
import { useTema } from '@shared/theme/ProveedorTema';

import { useDinero } from '../../hooks/useDinero';
import type { SumaDelFormulario } from '../../use-cases/escribirPresupuesto';
import { MedidorDeGasto } from './MedidorDeGasto';

export interface PropsCuantoVaRepartido {
  readonly suma: SumaDelFormulario;
  readonly ingreso: number | null;
  readonly moneda: Moneda;
}

export function CuantoVaRepartido({
  suma: { repartido, porRepartir },
  ingreso,
  moneda,
}: PropsCuantoVaRepartido) {
  const { t } = useTranslation();
  const { colores, espaciado, radios } = useTema();
  const { aLaVista } = useDinero();
  const queda =
    porRepartir === null
      ? null
      : porRepartir === 0
        ? t('finanzas.presupuesto.escribir.todoRepartido')
        : t(`finanzas.presupuesto.escribir.${porRepartir > 0 ? 'porRepartir' : 'deMas'}`, {
            valor: aLaVista(Math.abs(porRepartir), moneda),
          });
  return (
    <View
      accessible
      accessibilityLiveRegion="polite"
      style={{
        gap: espaciado.sm,
        paddingHorizontal: espaciado.md,
        paddingVertical: espaciado.sm + 2,
        borderRadius: radios.md,
        backgroundColor: colores.fondoElevado,
        boxShadow: colores.sombraTarjeta,
      }}
    >
      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          columnGap: espaciado.md,
        }}
      >
        <Texto nivel="etiqueta">
          {t('finanzas.presupuesto.escribir.repartido', { valor: aLaVista(repartido, moneda) })}
        </Texto>
        {queda === null ? null : (
          <Texto nivel="nota" tono="secundario">
            {queda}
          </Texto>
        )}
      </View>
      {ingreso === null || ingreso === 0 ? null : <MedidorDeGasto parte={repartido / ingreso} />}
    </View>
  );
}
