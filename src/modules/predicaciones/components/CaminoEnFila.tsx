// El camino en una línea, arriba de cada parada: en cuál se está, y las demás a un toque.
//
// Las que ya tienen algo van teñidas. No se cuenta cuántas ni se dice cuáles quedan.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Icono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

import { PARADAS, type Parada } from '../use-cases/paradas';
import { ICONO_DE_LA_PARADA } from './aspectoDeParada';

export interface PropsCaminoEnFila {
  readonly enCual: Parada;
  /** Si en esa parada hay algo escrito. */
  readonly conAlgo: (parada: Parada) => boolean;
  readonly alIr: (parada: Parada) => void;
}

const LADO = 34;

export function CaminoEnFila({ enCual, conAlgo, alIr }: PropsCaminoEnFila) {
  const { t } = useTranslation();
  const { colores, radios } = useTema();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', alignSelf: 'center' }}>
      {PARADAS.map((parada, i) => {
        const esta = parada === enCual;
        const { fondo, color } = colores.tintes.acento;
        const suyo = conAlgo(parada);
        return (
          <View key={parada} style={{ flexDirection: 'row', alignItems: 'center' }}>
            {i === 0 ? null : (
              <View
                style={{ width: 14, height: 2, backgroundColor: colores.campoBorde, opacity: 0.5 }}
              />
            )}
            <Pulsable
              onPress={() => {
                if (!esta) alIr(parada);
              }}
              accessibilityLabel={t(`predicaciones.paradas.${parada}.nombre`)}
              accessibilityState={{ selected: esta }}
              estiloInterior={{
                minWidth: AREA_TACTIL_MINIMA,
                minHeight: AREA_TACTIL_MINIMA,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <View
                style={{
                  width: LADO,
                  height: LADO,
                  borderRadius: radios.completo,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderWidth: esta || suyo ? 0 : 1,
                  borderColor: colores.campoBorde,
                  backgroundColor: esta ? colores.relleno : suyo ? fondo : colores.ficha,
                }}
              >
                <Icono
                  nombre={ICONO_DE_LA_PARADA[parada]}
                  color={esta ? colores.sobreRelleno : suyo ? color : colores.textoTenue}
                  tamano={16}
                />
              </View>
            </Pulsable>
          </View>
        );
      })}
    </View>
  );
}
