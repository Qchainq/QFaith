// Lo primero que se ve: el cielo de esta hora, el día que es y un saludo.
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AIRE_ARRIBA } from '@shared/components/Cabecera';
import { ALTO_DE_MONTES, Horizonte, type HoraDelCielo } from '@shared/components/dibujos/Horizonte';
import { useHuecos } from '@shared/components/huecos';
import { Icono } from '@shared/components/Icono';
import { Monograma } from '@shared/components/Monograma';
import { Pulsable } from '@shared/components/Pulsable';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

/** Con menos alto que esto, el paisaje se comería la pantalla. */
const ALTO_JUSTO = 560;

export interface PropsCabeceraDeInicio {
  /** Ya escritos como se leen. */
  readonly saludo: string;
  readonly fecha: string;
  readonly nombre: string | null;
  readonly hora: HoraDelCielo;
  /** Cuánto se mete lo primero en el paisaje. */
  readonly montado: number;
  readonly alBuscar: () => void;
  readonly alAbrirPerfil: () => void;
}

export function CabeceraDeInicio({
  saludo,
  fecha,
  nombre,
  hora,
  montado,
  alBuscar,
  alAbrirPerfil,
}: PropsCabeceraDeInicio) {
  const { t } = useTranslation();
  const { escena, espaciado, radios } = useTema();
  const { lateral } = useHuecos();
  const { top } = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const justo = height < ALTO_JUSTO;
  const montes = justo ? 84 : ALTO_DE_MONTES;

  return (
    <View
      style={{
        paddingTop: top + AIRE_ARRIBA,
        paddingHorizontal: lateral,
        // Entre lo escrito y lo primero se ve el horizonte.
        paddingBottom: montado + (justo ? espaciado.lg : 88),
      }}
    >
      <Horizonte hora={hora} desde={top} montes={montes} />
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: espaciado.sm,
          minHeight: AREA_TACTIL_MINIMA,
        }}
      >
        <Texto nivel="texto" style={{ flex: 1, color: escena.sobre }}>
          {fecha}
        </Texto>
        <Pulsable
          onPress={alBuscar}
          accessibilityLabel={t('inicio.buscar')}
          estiloInterior={{
            width: AREA_TACTIL_MINIMA,
            height: AREA_TACTIL_MINIMA,
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: radios.completo,
            borderWidth: 1,
            borderColor: escena.cristalBorde,
            backgroundColor: escena.cristal,
          }}
        >
          <Icono nombre="buscar" color={escena.sobre} tamano={19} />
        </Pulsable>
        <Pulsable onPress={alAbrirPerfil} accessibilityLabel={t('inicio.abrirPerfil')}>
          <Monograma nombre={nombre} enBlanco />
        </Pulsable>
      </View>
      <Texto
        nivel="tituloPrincipal"
        serif
        accessibilityRole="header"
        style={{ marginTop: 10, color: escena.sobre }}
      >
        {saludo}
      </Texto>
    </View>
  );
}
