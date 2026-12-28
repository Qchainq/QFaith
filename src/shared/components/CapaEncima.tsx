// Algo que se mira un momento sobre la pantalla, sin salir de ella.
//
// Va dentro de la pantalla y no en una ventana del sistema: una ventana se
// quedaría por encima del bloqueo.
import { useMemo, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Fondo } from '@shared/components/Fondo';
import { ContextoHuecos, type Huecos } from '@shared/components/huecos';
import { Icono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

export interface Encima {
  /** Ya traducido por quien llama. */
  readonly titulo: string;
  readonly contenido: ReactNode;
  readonly alCerrar: () => void;
}

export interface PropsCapaEncima extends Encima {
  readonly arriba: number;
  /** Lo que tapan la barra de pestañas y la franja del sistema. */
  readonly abajo: number;
  readonly lateral: number;
  readonly anchoMaximo: number;
}

export function CapaEncima({
  titulo,
  contenido,
  alCerrar,
  arriba,
  abajo,
  lateral,
  anchoMaximo,
}: PropsCapaEncima) {
  const { t } = useTranslation();
  const tema = useTema();
  const huecos = useMemo<Huecos>(
    () => ({ lateral, reservado: abajo, accion: 0 }),
    [lateral, abajo],
  );
  return (
    <View
      accessibilityViewIsModal
      style={[
        StyleSheet.absoluteFill,
        styles.capa,
        {
          paddingTop: arriba,
          paddingBottom: abajo,
          paddingHorizontal: lateral,
          backgroundColor: tema.colores.fondo,
        },
      ]}
    >
      <Fondo />
      <View style={[styles.columna, { maxWidth: anchoMaximo, gap: tema.espaciado.md }]}>
        <View style={[styles.cabecera, { gap: tema.espaciado.md }]}>
          <Texto
            nivel="subtitulo"
            accessibilityRole="header"
            numberOfLines={2}
            style={styles.titulo}
          >
            {titulo}
          </Texto>
          <Pulsable
            onPress={alCerrar}
            accessibilityLabel={t('comun.cerrar')}
            estiloInterior={[
              styles.cerrar,
              {
                borderRadius: tema.radios.completo,
                borderColor: tema.colores.cristalBorde,
                backgroundColor: tema.colores.cristal,
              },
            ]}
          >
            <Icono nombre="cerrar" color={tema.colores.textoPrincipal} tamano={22} />
          </Pulsable>
        </View>
        <ContextoHuecos.Provider value={huecos}>{contenido}</ContextoHuecos.Provider>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  capa: { alignItems: 'center' },
  columna: { flex: 1, width: '100%' },
  cabecera: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  titulo: { flexShrink: 1 },
  cerrar: {
    width: AREA_TACTIL_MINIMA,
    height: AREA_TACTIL_MINIMA,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
