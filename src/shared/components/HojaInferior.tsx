// Una hoja que sube desde abajo para hacer algo con lo que se está mirando, sin taparlo.
//
// Va en el `pie` de la pantalla y no por encima: lo que se lee se queda con el sitio que
// sobra, y se puede seguir desplazando.
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { PanResponder, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BotonesDeCabecera } from '@shared/components/BotonesDeCabecera';
import { Texto } from '@shared/components/Texto';
import { useAtras } from '@shared/navigation/atras';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

export interface PropsHojaInferior {
  /** Ya traducido por quien llama. */
  readonly titulo: string;
  readonly alCerrar: () => void;
  readonly children: ReactNode;
}

/** Lo que sobresale a cada lado del margen de la pantalla. */
const SOBRESALE = 12;
/** Bajarla de un tirón la cierra. Menos es haberla rozado. */
const TIRON = 36;

export function HojaInferior({ titulo, alCerrar, children }: PropsHojaInferior) {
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

  return (
    <View
      onAccessibilityEscape={alCerrar}
      style={{
        marginHorizontal: -SOBRESALE,
        // Llega casi hasta el borde: la franja del sistema queda dentro de ella.
        marginBottom: -bottom,
        paddingHorizontal: espaciado.md,
        paddingBottom: Math.max(espaciado.md, bottom),
        gap: espaciado.md - 2,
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
      </View>
      {children}
    </View>
  );
}
