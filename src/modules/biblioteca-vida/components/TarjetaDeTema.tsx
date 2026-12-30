// Un tema, y cuánto se ha escrito de él. Dos por fila, si caben sus nombres.
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';

import { Pulsable } from '@shared/components/Pulsable';
import { Texto } from '@shared/components/Texto';
import { medidaDe } from '@shared/theme/dimensiones';
import { useTema } from '@shared/theme/ProveedorTema';
import type { NombreTinte } from '@shared/theme/tokens';

import type { Tema } from '../models/biblioteca';
import type { TemaConTextos } from '../use-cases/vistas';

/** Siempre el mismo, para reconocerlo aunque cambie de sitio. No dice nada del tema. */
export const TINTE_DE_TEMA: Readonly<Record<Tema, NombreTinte>> = {
  familia: 'acento',
  esperanza: 'dorado',
  perdon: 'arcilla',
  fe: 'oliva',
  ansiedad: 'acento',
  gozo: 'dorado',
  amor: 'arcilla',
  servicio: 'oliva',
  liderazgo: 'acento',
  evangelismo: 'dorado',
};

/** Lo que mide «Evangelismo», la palabra más larga, con la letra de siempre. */
const LA_MAS_LARGA = 124;
/** El hueco entre la tarjeta y la línea que rodea a la elegida. Está siempre: nada se mueve. */
const HUECO = 3;
const LINEA = 2.5;
/** Lo que sobresale de la tarjeta: quien las pone lo resta de sus márgenes. */
export const SOBRESALE = HUECO + LINEA;

export interface PropsTarjetaDeTema extends TemaConTextos {
  readonly elegido: boolean;
  readonly alPulsar: () => void;
}

export function TarjetaDeTema({ tema, cuantos, elegido, alPulsar }: PropsTarjetaDeTema) {
  const { t } = useTranslation();
  const { colores, espaciado, radios } = useTema();
  const { width, height } = useWindowDimensions();
  const margen = espaciado.md - 2;
  const media = medidaDe(width, height).anchoDeContenido / 2 - SOBRESALE - 2 * margen;
  const caben = media >= LA_MAS_LARGA;
  const { fondo, color } = colores.tintes[TINTE_DE_TEMA[tema]];
  const nombre = t(`biblioteca.temas.${tema}`);
  const cuantosHay = t('biblioteca.textos', { count: cuantos });
  return (
    <Pulsable
      onPress={alPulsar}
      accessibilityLabel={`${nombre}, ${cuantosHay}`}
      accessibilityState={{ selected: elegido }}
      estilo={{ width: caben ? '50%' : '100%' }}
      estiloInterior={{
        padding: HUECO,
        borderWidth: LINEA,
        borderColor: elegido ? colores.acento : `${colores.fondo}00`,
        borderRadius: radios.lg + HUECO,
      }}
    >
      <View
        style={{
          minHeight: 70,
          justifyContent: 'center',
          paddingHorizontal: margen,
          paddingVertical: espaciado.sm + espaciado.xs,
          borderRadius: radios.lg - LINEA,
          backgroundColor: fondo,
        }}
      >
        <Texto
          nivel="lectura"
          serif
          // En media pantalla no crece más de lo que cabe esa palabra.
          {...(caben ? { maxFontSizeMultiplier: media / LA_MAS_LARGA } : {})}
          style={{ color, fontWeight: '600' }}
        >
          {nombre}
        </Texto>
        <Texto nivel="pie" style={{ color }}>
          {cuantosHay}
        </Texto>
      </View>
    </Pulsable>
  );
}
