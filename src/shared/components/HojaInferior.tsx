// Una hoja que sube desde abajo para hacer algo con lo que se está mirando, sin taparlo.
//
// Va en el `pie` de la pantalla y no por encima: lo que se lee se queda con el sitio que
// sobra, y se puede seguir desplazando. Si no cabe entera, se desplaza ella por dentro, y
// el título y «Cerrar» se quedan a la vista.
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { PanResponder, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BotonesDeCabecera } from '@shared/components/BotonesDeCabecera';
import { SiNoCabe } from '@shared/components/SiNoCabe';
import type { Sitio } from '@shared/components/sitio';
import { Texto } from '@shared/components/Texto';
import { useAtras } from '@shared/navigation/atras';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

export interface PropsHojaInferior {
  /** Ya traducido por quien llama. */
  readonly titulo: string;
  readonly alCerrar: () => void;
  readonly children: ReactNode;
  /** Una línea bajo el título, que tampoco se desplaza. */
  readonly bajoElTitulo?: ReactNode;
  /** Lo que ocupa como mucho, cuando lo de encima se sigue usando. Lo demás se desplaza. */
  readonly alto?: number;
  /** Para abrirse otra vez por donde se iba. */
  readonly sitio?: Sitio | undefined;
}

/** Lo que sobresale a cada lado del margen de la pantalla. */
const SOBRESALE = 12;
/** Bajarla de un tirón la cierra. Menos es haberla rozado. */
const TIRON = 36;

export function HojaInferior({
  titulo,
  alCerrar,
  children,
  bajoElTitulo,
  alto,
  sitio,
}: PropsHojaInferior) {
  const { t } = useTranslation();
  const { colores, espaciado, radios } = useTema();
  const { bottom } = useSafeAreaInsets();
  useAtras(() => {
    alCerrar();
    return true;
  });
  const [arrastre] = useState(() => ({ alCerrar }));
  arrastre.alCerrar = alCerrar;
  const [tirador] = useState(() =>
    PanResponder.create({
      onMoveShouldSetPanResponder: (_evento, { dy, dx }) => dy > 6 && dy > Math.abs(dx),
      onPanResponderRelease: (_evento, { dy }) => {
        if (dy > TIRON) arrastre.alCerrar();
      },
    }),
  );

  // Llega casi hasta el borde: la franja del sistema queda dentro de ella.
  const debajo = Math.max(espaciado.md, bottom);
  const separacion = espaciado.md - 2;

  return (
    <View
      onAccessibilityEscape={alCerrar}
      style={{
        flexShrink: 1,
        maxHeight: alto,
        marginHorizontal: -SOBRESALE,
        marginBottom: -bottom,
        paddingHorizontal: espaciado.md,
        paddingBottom: debajo,
        gap: separacion,
        borderRadius: radios.xl,
        backgroundColor: colores.fondoElevado,
        boxShadow: colores.sombraFlotante,
      }}
    >
      <View {...tirador.panHandlers} style={{ paddingTop: espaciado.sm }}>
        <View
          style={{
            alignSelf: 'center',
            width: 36,
            height: 5,
            borderRadius: radios.completo,
            backgroundColor: colores.interruptor.quitado,
            opacity: 0.6,
          }}
        />
        <View
          style={{
            minHeight: AREA_TACTIL_MINIMA,
            marginTop: espaciado.sm - 2,
            justifyContent: 'center',
          }}
        >
          <Texto
            nivel="boton"
            accessibilityRole="header"
            accessibilityLiveRegion="polite"
            style={{ textAlign: 'center', marginHorizontal: AREA_TACTIL_MINIMA + espaciado.sm }}
          >
            {titulo}
          </Texto>
          <View style={{ position: 'absolute', right: -espaciado.xs }}>
            <BotonesDeCabecera
              botones={[{ icono: 'cerrar', etiqueta: t('comun.cerrar'), alPulsar: alCerrar }]}
            />
          </View>
        </View>
        {bajoElTitulo}
      </View>
      <SiNoCabe
        separacion={separacion}
        arriba={separacion}
        lados={espaciado.md}
        abajo={debajo}
        radio={radios.xl}
        sitio={sitio}
      >
        {children}
      </SiNoCabe>
    </View>
  );
}
