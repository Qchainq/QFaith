// Un tema, y cuánto se ha escrito de él. Dos por fila.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Pulsable } from '@shared/components/Pulsable';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';
import type { NombreTinte } from '@shared/theme/tokens';

import type { Tema } from '../models/biblioteca';
import type { TemaConTextos } from '../use-cases/organizarBiblioteca';

/** Siempre el mismo, para reconocerlo aunque cambie de sitio. No dice nada del tema. */
const TINTES: Readonly<Record<Tema, NombreTinte>> = {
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

/** Media pantalla para una palabra: más grande, «Evangelismo» se partiría. */
const LETRA_MAXIMA = 1.15;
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
  const { fondo, color } = colores.tintes[TINTES[tema]];
  const nombre = t(`biblioteca.temas.${tema}`);
  const cuantosHay = t('biblioteca.textos', { count: cuantos });
  return (
    <Pulsable
      onPress={alPulsar}
      accessibilityLabel={`${nombre}, ${cuantosHay}`}
      accessibilityState={{ selected: elegido }}
      estilo={{ width: '50%' }}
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
          paddingHorizontal: espaciado.md,
          paddingVertical: espaciado.sm + espaciado.xs,
          borderRadius: radios.lg - LINEA,
          backgroundColor: fondo,
        }}
      >
        <Texto
          nivel="lectura"
          serif
          maxFontSizeMultiplier={LETRA_MAXIMA}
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
