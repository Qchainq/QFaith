// Lo gastado en cada cosa, de más a menos. Todas del mismo color: lo que distingue una de otra es su
// nombre, y lo que se compara es lo largo.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Boton } from '@shared/components/Boton';
import { CALLADO } from '@shared/components/dibujos/adornos';
import { Pulsable } from '@shared/components/Pulsable';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';
import type { Moneda } from '@shared/i18n/dinero';
import { useTema } from '@shared/theme/ProveedorTema';

import { useDinero } from '../../hooks/useDinero';
import { useNombres } from '../../hooks/useNombres';
import { useEnFinanzas } from '../../services/contextoFinanzas';
import { deMasAMenos } from '../../use-cases/periodo';

const A_LA_VISTA = 6;
/** Lo poco también se ve. */
const LO_MENOS = 2;

export interface PropsEnQueSeFue {
  readonly porCategoria: ReadonlyMap<string, number>;
  readonly moneda: Moneda;
  readonly mes: string;
}

export function EnQueSeFue({ porCategoria, moneda, mes }: PropsEnQueSeFue) {
  const { t } = useTranslation();
  const { colores, espaciado } = useTema();
  const { ir } = useEnFinanzas();
  const { dinero } = useDinero();
  const { deCategoria } = useNombres();
  const [todas, setTodas] = useState(false);

  const hay = deMasAMenos(porCategoria);
  const mayor = hay[0]?.[1] ?? 0;
  // Pedir ver una sola más sobraría.
  const vistas = todas || hay.length <= A_LA_VISTA + 1 ? hay : hay.slice(0, A_LA_VISTA);
  return (
    <Superficie separacion="xs">
      {vistas.map(([categoria, cuanto]) => {
        const nombre = deCategoria(categoria);
        const cifra = dinero(cuanto, moneda);
        return (
          <Pulsable
            key={categoria}
            onPress={() => ir({ nombre: 'movimientos', filtro: { categoria, mes } })}
            accessibilityLabel={`${nombre}: ${cifra}`}
            accessibilityHint={t('finanzas.presupuesto.linea.pista')}
            estiloInterior={{
              minHeight: AREA_TACTIL_MINIMA,
              justifyContent: 'center',
              gap: espaciado.xs,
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
              <Texto nivel="nota" style={{ flexShrink: 1 }}>
                {nombre}
              </Texto>
              <Texto nivel="nota" tono="secundario" style={{ fontVariant: ['tabular-nums'] }}>
                {cifra}
              </Texto>
            </View>
            <View {...CALLADO} style={{ height: 8 }}>
              <View
                style={{
                  height: 8,
                  width: `${Math.max(LO_MENOS, Math.round((cuanto / mayor) * 100))}%`,
                  borderTopRightRadius: 4,
                  borderBottomRightRadius: 4,
                  backgroundColor: colores.tintes.azul.vivo,
                }}
              />
            </View>
          </Pulsable>
        );
      })}
      {vistas.length === hay.length ? null : (
        <Boton
          compacto
          variante="texto"
          etiqueta={t('finanzas.informes.verLasDemas', { count: hay.length - vistas.length })}
          onPress={() => setTodas(true)}
        />
      )}
    </Superficie>
  );
}
