// Un tema, y cuánto se ha escrito de él. Dos por fila, si caben sus nombres.
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';

import { Icono, type NombreIcono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Texto } from '@shared/components/Texto';
import { medidaDe } from '@shared/theme/dimensiones';
import { useTema } from '@shared/theme/ProveedorTema';
import type { NombreTinte } from '@shared/theme/tokens';

import type { Tema } from '../models/biblioteca';
import type { TemaConTextos } from '../use-cases/vistas';

/**
 * Siempre los mismos, para reconocerlo aunque cambie de sitio. El color no dice nada del tema:
 * ninguno es de alarma.
 */
export const ASPECTO_DE_TEMA: Readonly<
  Record<Tema, { readonly tinte: NombreTinte; readonly icono: NombreIcono }>
> = {
  familia: { tinte: 'acento', icono: 'inicio' },
  esperanza: { tinte: 'dorado', icono: 'amanecer' },
  perdon: { tinte: 'arcilla', icono: 'hoja' },
  fe: { tinte: 'oliva', icono: 'cruz' },
  ansiedad: { tinte: 'acento', icono: 'nube' },
  gozo: { tinte: 'dorado', icono: 'pulso' },
  amor: { tinte: 'arcilla', icono: 'oracion' },
  servicio: { tinte: 'oliva', icono: 'servicio' },
  liderazgo: { tinte: 'acento', icono: 'accion' },
  evangelismo: { tinte: 'dorado', icono: 'novedades' },
};

/** Lo que mide «Evangelismo», la palabra más larga, con la letra de siempre. */
const LA_MAS_LARGA = 104;
const LADO_DEL_ICONO = 20;

export interface PropsTarjetaDeTema extends TemaConTextos {
  readonly alPulsar: () => void;
}

export function TarjetaDeTema({ tema, cuantos, alPulsar }: PropsTarjetaDeTema) {
  const { t } = useTranslation();
  const { colores, espaciado, radios } = useTema();
  const { width, height } = useWindowDimensions();
  const media = (medidaDe(width, height).anchoDeContenido - espaciado.sm) / 2;
  const relleno = espaciado.md - 2;
  const paraElNombre = media - 2 * relleno - LADO_DEL_ICONO - espaciado.xs;
  const caben = paraElNombre >= LA_MAS_LARGA;
  const { tinte, icono } = ASPECTO_DE_TEMA[tema];
  const { fondo, color } = colores.tintes[tinte];
  const nombre = t(`biblioteca.temas.${tema}`);
  const cuantosHay = t('biblioteca.textos', { count: cuantos });
  return (
    <Pulsable
      onPress={alPulsar}
      accessibilityLabel={`${nombre}, ${cuantosHay}`}
      // La que se queda sola en su fila la llena.
      estilo={{ flexGrow: 1, flexBasis: caben ? media : '100%' }}
      estiloInterior={{
        minHeight: 74,
        justifyContent: 'center',
        paddingHorizontal: relleno,
        paddingVertical: espaciado.sm + espaciado.xs,
        borderRadius: radios.lg,
        backgroundColor: fondo,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: espaciado.xs }}>
        <Texto
          nivel="lectura"
          serif
          // En media pantalla no crece más de lo que cabe esa palabra.
          {...(caben ? { maxFontSizeMultiplier: paraElNombre / LA_MAS_LARGA } : {})}
          style={{ flex: 1, color, fontWeight: '600' }}
        >
          {nombre}
        </Texto>
        <Icono nombre={icono} color={color} tamano={LADO_DEL_ICONO} />
      </View>
      <Texto nivel="pie" style={{ color }}>
        {cuantosHay}
      </Texto>
    </Pulsable>
  );
}
