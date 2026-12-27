// «¿Salir sin guardar?»
//
// Va dentro de la pantalla y no en una ventana del sistema: una ventana se
// quedaría por encima del bloqueo.
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Boton } from '@shared/components/Boton';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { colorDelFondo } from '@shared/theme/degradado';
import { useTema } from '@shared/theme/ProveedorTema';

export interface PropsPreguntaDeSalida {
  readonly alSeguir: () => void;
  readonly alSalir: () => void;
  /** Lo que tapan la barra de pestañas y la franja del sistema. */
  readonly abajo: number;
  readonly lateral: number;
  readonly anchoMaximo: number;
}

export function PreguntaDeSalida({
  alSeguir,
  alSalir,
  abajo,
  lateral,
  anchoMaximo,
}: PropsPreguntaDeSalida) {
  const { t } = useTranslation();
  const tema = useTema();
  return (
    <View
      accessibilityViewIsModal
      style={[
        StyleSheet.absoluteFill,
        styles.fondo,
        {
          paddingBottom: abajo + tema.espaciado.md,
          paddingHorizontal: lateral,
          // Lo de detrás se intuye, pero no compite con lo que se pregunta.
          backgroundColor: colorDelFondo(tema.colores.degradadoFondo, 1, 0.86),
        },
      ]}
    >
      <Superficie separacion="sm" estilo={[styles.tarjeta, { maxWidth: anchoMaximo }]}>
        <Texto nivel="subtitulo" accessibilityRole="header" accessibilityLiveRegion="assertive">
          {t('salida.titulo')}
        </Texto>
        <Texto nivel="texto" tono="secundario" style={{ marginBottom: tema.espaciado.sm }}>
          {t('salida.texto')}
        </Texto>
        <Boton etiqueta={t('salida.seguir')} onPress={alSeguir} />
        <Boton variante="texto" destructivo etiqueta={t('salida.salir')} onPress={alSalir} />
      </Superficie>
    </View>
  );
}

const styles = StyleSheet.create({
  fondo: { justifyContent: 'flex-end', alignItems: 'center' },
  tarjeta: { width: '100%' },
});
