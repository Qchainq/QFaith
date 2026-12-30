// «¿Salir sin guardar?»
//
// Va dentro de la pantalla y no en una ventana del sistema: una ventana se
// quedaría por encima del bloqueo.
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Boton } from '@shared/components/Boton';
import { SiNoCabe } from '@shared/components/SiNoCabe';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

export interface PropsPreguntaDeSalida {
  readonly alSeguir: () => void;
  readonly alSalir: () => void;
  readonly arriba: number;
  /** Lo que tapan la barra de pestañas y la franja del sistema. */
  readonly abajo: number;
  readonly lateral: number;
}

export function PreguntaDeSalida({
  alSeguir,
  alSalir,
  arriba,
  abajo,
  lateral,
}: PropsPreguntaDeSalida) {
  const { t } = useTranslation();
  const tema = useTema();
  return (
    <View
      accessibilityViewIsModal
      onAccessibilityEscape={alSeguir}
      style={[
        StyleSheet.absoluteFill,
        styles.fondo,
        {
          paddingTop: arriba,
          paddingBottom: abajo + tema.espaciado.md,
          paddingHorizontal: lateral,
          // Lo de detrás se intuye, pero no compite con lo que se pregunta.
          backgroundColor: tema.colores.velo,
        },
      ]}
    >
      <Superficie separacion="sm" estilo={styles.tarjeta}>
        <Texto nivel="subtitulo" accessibilityRole="header" accessibilityLiveRegion="assertive">
          {t('salida.titulo')}
        </Texto>
        <SiNoCabe
          separacion={tema.espaciado.sm}
          arriba={tema.espaciado.sm}
          lados={tema.espaciado.ml}
          abajo={tema.espaciado.ml}
          radio={tema.radios.lg}
        >
          <Texto nivel="texto" tono="secundario" style={{ marginBottom: tema.espaciado.sm }}>
            {t('salida.texto')}
          </Texto>
          <Boton etiqueta={t('salida.seguir')} onPress={alSeguir} />
          <Boton variante="texto" destructivo etiqueta={t('salida.salir')} onPress={alSalir} />
        </SiNoCabe>
      </Superficie>
    </View>
  );
}

const styles = StyleSheet.create({
  fondo: { justifyContent: 'flex-end', alignItems: 'center' },
  tarjeta: { width: '100%', flexShrink: 1 },
});
