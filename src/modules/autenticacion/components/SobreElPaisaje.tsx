// Lo que va encima de un paisaje: se lee arriba, en el cielo, y se pulsa abajo.
import { useState, type ReactNode } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AIRE_ARRIBA } from '@shared/components/Cabecera';
import { altoDelCielo, Paisaje, type PropsPaisaje } from '@shared/components/dibujos/Paisaje';
import { Texto } from '@shared/components/Texto';
import { useMarco } from '@shared/state/estadoMarco';
import { medidaDe } from '@shared/theme/dimensiones';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

/** Los renglones de una bienvenida, cortos: se leen de un vistazo. */
const ANCHO_DEL_TITULO = 320;
const ANCHO_DEL_TEXTO = 244;
/** Más bajo que esto no hay sitio para todo sin tener que bajar. */
const ALTO_JUSTO = 520;
/** Más grande no cabría sin tener que bajar. */
const LETRA_MAXIMA = 1.7;

export interface PropsSobreElPaisaje extends Pick<PropsPaisaje, 'sol'> {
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
  const { lateral, orientacion } = medidaDe(width, height);
  // Tumbado sobra ancho y falta alto: los renglones se alargan y el emblema no cabe.
  const tumbado = orientacion === 'horizontal' && height < ALTO_JUSTO;
  const estira = tumbado ? 1.5 : 1;
  // Con la letra grande lo escrito baja hasta el sol, y en blanco sobre amarillo no se lee.
  const [hastaDonde, setHastaDonde] = useState(0);
  useMarco({ arriba: 'light', abajo: 'light', sinPestanas: true });

  return (
    <View style={{ flex: 1, backgroundColor: escena.montes.dia[3] }}>
      <Paisaje sol={sol} cubierto={hastaDonde > altoDelCielo(width, height)} />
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
        <View
          style={{ alignItems: 'center', gap: espaciado.sm }}
          onLayout={({ nativeEvent: { layout } }) => setHastaDonde(layout.y + layout.height)}
        >
          {senal === undefined || tumbado ? null : (
            <View style={{ marginTop: height * 0.05, marginBottom: espaciado.sm }}>{senal}</View>
          )}
          <Texto
            nivel="portada"
            serif
            accessibilityRole="header"
            style={{
              color: escena.sobre,
              textAlign: 'center',
              maxWidth: ANCHO_DEL_TITULO * estira,
            }}
          >
            {titulo}
          </Texto>
          <Texto
            nivel="texto"
            maxFontSizeMultiplier={LETRA_MAXIMA}
            style={{
              color: escena.sobre,
              textAlign: 'center',
              maxWidth: ANCHO_DEL_TEXTO * estira * estira,
            }}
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
