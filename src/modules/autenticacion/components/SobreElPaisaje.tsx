// Lo que va encima de un paisaje: se lee arriba, en el cielo, y se pulsa abajo.
import type { ReactNode } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AIRE_ARRIBA } from '@shared/components/Cabecera';
import { Paisaje, type PropsPaisaje } from '@shared/components/dibujos/Paisaje';
import { Texto } from '@shared/components/Texto';
import { useMarco } from '@shared/state/estadoMarco';
import { medidaDe } from '@shared/theme/dimensiones';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

/** Los renglones de una bienvenida, cortos: se leen de un vistazo. */
const ANCHO_DEL_TITULO = 320;
const ANCHO_DEL_TEXTO = 244;
/** Más grande, tapa el dibujo y no cabe en una palabra. */
const LETRA_MAXIMA = 1.4;

export interface PropsSobreElPaisaje extends PropsPaisaje {
  readonly titulo: string;
  readonly texto: string;
  /** Los botones de arriba. */
  readonly fila?: ReactNode;
  /** Encima del título. */
  readonly senal?: ReactNode;
  /** Lo que se puede hacer. */
  readonly children: ReactNode;
}

export function SobreElPaisaje({ sol, titulo, texto, fila, senal, children }: PropsSobreElPaisaje) {
  const { escena, espaciado } = useTema();
  const margenes = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { lateral } = medidaDe(width, height);
  useMarco({ arriba: 'light', abajo: 'light', sinPestanas: true });

  return (
    <View style={{ flex: 1, backgroundColor: escena.montes.dia[3] }}>
      <Paisaje sol={sol} />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          flexGrow: 1,
          paddingTop: margenes.top + AIRE_ARRIBA,
          paddingBottom: Math.max(margenes.bottom, espaciado.ml),
          paddingHorizontal: lateral,
        }}
      >
        <View style={{ minHeight: AREA_TACTIL_MINIMA, marginBottom: 10 }}>{fila}</View>
        <View style={{ alignItems: 'center', gap: espaciado.sm }}>
          {senal === undefined ? null : (
            <View style={{ marginTop: height * 0.05, marginBottom: espaciado.sm }}>{senal}</View>
          )}
          <Texto
            nivel="portada"
            serif
            accessibilityRole="header"
            maxFontSizeMultiplier={LETRA_MAXIMA}
            style={{ color: escena.sobre, textAlign: 'center', maxWidth: ANCHO_DEL_TITULO }}
          >
            {titulo}
          </Texto>
          <Texto
            nivel="texto"
            maxFontSizeMultiplier={LETRA_MAXIMA * 1.2}
            style={{ color: escena.sobre, textAlign: 'center', maxWidth: ANCHO_DEL_TEXTO }}
          >
            {texto}
          </Texto>
        </View>
        <View style={{ flexGrow: 1, minHeight: espaciado.xl }} />
        <View style={{ gap: espaciado.sm + 2 }}>{children}</View>
      </ScrollView>
    </View>
  );
}
