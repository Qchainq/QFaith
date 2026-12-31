// Una cifra con su nombre, y varias juntas. Al tocarla se ve de dónde sale.
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';

import { Pulsable } from '@shared/components/Pulsable';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import type { Moneda } from '@shared/i18n/dinero';
import { esLetraGrande, medidaDe } from '@shared/theme/dimensiones';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

import { useDinero } from '../../hooks/useDinero';
import { Cifra } from '../Cifra';
import { cabenAlLado } from './cabenAlLado';

export interface PropsDato {
  /** Ya traducido. */
  readonly nombre: string;
  readonly valor: number;
  readonly moneda: Moneda;
  readonly alPulsar: () => void;
  /** El nombre a un lado y la cifra al otro. Si no, uno encima de otra. */
  readonly enRenglon?: boolean;
}

export function Dato({ nombre, valor, moneda, alPulsar, enRenglon = false }: PropsDato) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const { dinero, tapadas } = useDinero();
  return (
    <Pulsable
      onPress={alPulsar}
      accessibilityLabel={nombre}
      accessibilityValue={{ text: tapadas ? t('finanzas.tapada') : dinero(valor, moneda) }}
      estiloInterior={{
        minHeight: AREA_TACTIL_MINIMA,
        paddingVertical: espaciado.xs,
        ...(enRenglon
          ? {
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: espaciado.md,
            }
          : { justifyContent: 'center' }),
      }}
    >
      <Texto nivel={enRenglon ? 'nota' : 'pie'} tono="secundario">
        {nombre}
      </Texto>
      <Cifra
        valor={valor}
        moneda={moneda}
        nivel="boton"
        {...(enRenglon ? { style: { flexShrink: 1 } } : {})}
      />
    </Pulsable>
  );
}

/**
 * Una al lado de otra si se leen enteras; si no, una debajo de otra. Una cifra a la que le faltan
 * dígitos no es una cifra más pequeña: es otra.
 */
export function Datos({ datos }: { readonly datos: readonly Omit<PropsDato, 'enRenglon'>[] }) {
  const { espaciado, tipografia } = useTema();
  const { dinero } = useDinero();
  const { width, height, fontScale } = useWindowDimensions();
  const ancho = medidaDe(width, height).anchoDeContenido - espaciado.md * 2;
  const alLado =
    !esLetraGrande(fontScale) &&
    cabenAlLado(
      datos.map(({ valor, moneda }) => dinero(valor, moneda)),
      { ancho, hueco: espaciado.sm, tamano: tipografia.escala.boton.tamano * fontScale },
    );
  return (
    <Superficie relleno="md">
      <View style={{ flexDirection: alLado ? 'row' : 'column', gap: alLado ? espaciado.sm : 0 }}>
        {datos.map((uno) => (
          <View key={uno.nombre} {...(alLado ? { style: { flex: 1, minWidth: 0 } } : {})}>
            <Dato {...uno} enRenglon={!alLado && !esLetraGrande(fontScale)} />
          </View>
        ))}
      </View>
    </Superficie>
  );
}
