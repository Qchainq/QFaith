// Lo que se escribió este mismo día en otros años. Si no hay nada, no se dice nada.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

import type { Pieza } from '../models/biblioteca';
import type { ConPiezas } from './ListaDePiezas';
import { LoQueDice } from './TarjetaDePieza';

/** Es para detenerse un momento, y no otra lista. */
const CABEN = 3;

export interface PropsUnDiaComoHoy extends Pick<ConPiezas, 'lineaDe' | 'alAbrir'> {
  readonly piezas: readonly Pieza[];
  readonly hoy: string;
}

export function UnDiaComoHoy({ piezas, hoy, lineaDe, alAbrir }: PropsUnDiaComoHoy) {
  const { t } = useTranslation();
  const { colores, espaciado } = useTema();
  if (piezas.length === 0) return null;
  const { color } = colores.tintes.dorado;
  return (
    <Superficie tinte="dorado" separacion="md">
      <Texto nivel="tituloSecundario" serif accessibilityRole="header" style={{ color }}>
        {t('biblioteca.deHoy.titulo')}
      </Texto>
      {piezas.slice(0, CABEN).map((pieza) => (
        <View key={pieza.id} style={{ gap: espaciado.xs }}>
          <Texto nivel="etiqueta" style={{ color }}>
            {t('biblioteca.deHoy.hace', {
              count: Number(hoy.slice(0, 4)) - Number(pieza.dia?.slice(0, 4)),
            })}
          </Texto>
          <LoQueDice
            {...lineaDe(pieza)}
            origen={pieza.origen}
            alAbrir={alAbrir === undefined ? undefined : () => alAbrir(pieza)}
          />
        </View>
      ))}
    </Superficie>
  );
}
