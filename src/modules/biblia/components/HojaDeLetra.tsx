// Cómo se lee: el tamaño de la letra, en qué traducción y si la pantalla se apaga. Se ve al
// momento: el texto sigue detrás.
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { LETRAS_AL_LEER } from '@modules/perfil/models/perfil';
import { Fila } from '@shared/components/Fila';
import { HojaInferior } from '@shared/components/HojaInferior';
import { Pulsable } from '@shared/components/Pulsable';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

import { SinApagarse } from './SinApagarse';

export interface PropsHojaDeLetra {
  /** Una de `LETRAS_AL_LEER`. */
  readonly letra: number;
  readonly alCambiar: (letra: number) => void;
  readonly traduccion: string | null;
  readonly alVerTraducciones: () => void;
  readonly alCerrar: () => void;
  /** Lo demás que se puede elegir donde se lee. */
  readonly children?: ReactNode;
}

/** Aquí son una muestra: con la letra del sistema al máximo no cabrían las cinco. */
const LETRA_MAXIMA = 1.2;

export function HojaDeLetra({
  letra,
  alCambiar,
  traduccion,
  alVerTraducciones,
  alCerrar,
  children,
}: PropsHojaDeLetra) {
  const { t } = useTranslation();
  const { colores, espaciado, radios } = useTema();
  return (
    <HojaInferior titulo={t('biblia.letra.titulo')} alCerrar={alCerrar}>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={t('biblia.letra.titulo')}
        style={{ flexDirection: 'row', gap: espaciado.sm }}
      >
        {LETRAS_AL_LEER.map((una) => {
          const puesta = una === letra;
          return (
            <Pulsable
              key={una}
              onPress={() => alCambiar(una)}
              accessibilityRole="radio"
              accessibilityLabel={t('biblia.letra.tamano', { porciento: Math.round(una * 100) })}
              accessibilityState={{ checked: puesta }}
              estilo={{ flex: 1 }}
              estiloInterior={{
                height: AREA_TACTIL_MINIMA + espaciado.sm,
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: radios.md,
                borderWidth: puesta ? 2 : 1,
                borderColor: puesta ? colores.acento : colores.separador,
                backgroundColor: puesta ? colores.tintes.acento.fondo : 'transparent',
              }}
            >
              <Texto
                nivel="lectura"
                serif
                maxFontSizeMultiplier={LETRA_MAXIMA}
                style={{ fontSize: 18 * una, lineHeight: 26 * una }}
              >
                {t('biblia.letra.muestra')}
              </Texto>
            </Pulsable>
          );
        })}
      </View>
      {traduccion === null ? null : (
        <Fila
          icono="biblia"
          titulo={traduccion}
          detalle={t('biblia.traducciones.una')}
          alPulsar={alVerTraducciones}
        />
      )}
      {children}
      <SinApagarse />
    </HojaInferior>
  );
}
