// Lo que sale al tocar el «+»: todo lo que se puede empezar, desde cualquier sitio.
//
// Va dentro de la pantalla y no en una ventana del sistema: una ventana se quedaría por
// encima del bloqueo.
import { BlurView } from 'expo-blur';
import { Fragment, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EmblemaLleno } from '@shared/components/Emblema';
import { Icono, type NombreIcono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Texto } from '@shared/components/Texto';
import { useAtras } from '@shared/navigation/atras';
import { useMarco } from '@shared/state/estadoMarco';
import { BARRA_PESTANAS } from '@shared/theme/dimensiones';
import { useTema } from '@shared/theme/ProveedorTema';
import type { NombreTono } from '@shared/theme/tokens';
import { useMovimientoReducido } from '@shared/theme/useMovimientoReducido';

/** La agenda, la primera: es lo que más se apunta, y lo que da nombre a la aplicación. */
const QUE = [
  { que: 'agenda', icono: 'calendario', tono: 'marino' },
  { que: 'persona', icono: 'persona', tono: 'arcilla' },
  { que: 'predicacion', icono: 'predicacion', tono: 'azul' },
  { que: 'diario', icono: 'diario', tono: 'azul' },
  { que: 'peticion', icono: 'oracion', tono: 'arcilla' },
  { que: 'habito', icono: 'hecho', tono: 'oliva' },
  { que: 'meta', icono: 'metas', tono: 'oliva' },
  { que: 'plan', icono: 'planes', tono: 'oliva' },
  { que: 'gasto', icono: 'sale', tono: 'oliva' },
  { que: 'ingreso', icono: 'entra', tono: 'oliva' },
  { que: 'recuerdo', icono: 'memorial', tono: 'dorado' },
  { que: 'sermon', icono: 'sermones', tono: 'azul' },
] as const satisfies readonly {
  readonly que: string;
  readonly icono: NombreIcono;
  readonly tono: NombreTono;
}[];

export type Creable = (typeof QUE)[number]['que'];

export interface PropsMenuCrear {
  readonly alElegir: (que: Creable) => void;
  readonly alCerrar: () => void;
  /** Donde empieza la barra, que se queda a la vista. */
  readonly abajo: number;
}

export function MenuCrear({ alElegir, alCerrar, abajo }: PropsMenuCrear) {
  const { t } = useTranslation();
  const { colores, cristal, espaciado, movimiento, radios } = useTema();
  const { top } = useSafeAreaInsets();
  const quieto = useMovimientoReducido();
  const [entrada] = useState(() => new Animated.Value(quieto ? 1 : 0));

  useEffect(() => {
    if (quieto) return;
    Animated.timing(entrada, {
      toValue: 1,
      duration: movimiento.duracion.normal,
      useNativeDriver: true,
    }).start();
  }, [entrada, quieto, movimiento]);

  useAtras(() => {
    alCerrar();
    return true;
  });
  useMarco({ arriba: 'light', abajo: 'light', sinPestanas: false });

  return (
    <Animated.View style={[StyleSheet.absoluteFill, { opacity: entrada }]}>
      <BlurView
        intensity={cristal.intensidadDesenfoque}
        tint="dark"
        style={StyleSheet.absoluteFill}
      />
      <Pressable
        onPress={alCerrar}
        // Quien no ve la pantalla cierra con el botón, que ya lo dice.
        accessible={false}
        style={[StyleSheet.absoluteFill, { backgroundColor: colores.velo }]}
      />
      <Animated.View
        accessibilityViewIsModal
        onAccessibilityEscape={alCerrar}
        style={[
          styles.tarjeta,
          {
            bottom: abajo + espaciado.md,
            // Con la letra muy grande, o en un teléfono bajo, no cabe entero: se desplaza.
            maxHeight: '100%',
            top,
            transform: [
              { translateY: entrada.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) },
            ],
          },
        ]}
      >
        <View
          style={{
            flexShrink: 1,
            borderRadius: radios.xl,
            backgroundColor: colores.barraNitida,
            boxShadow: colores.sombraFlotante,
          }}
        >
          <ScrollView
            showsVerticalScrollIndicator={false}
            style={{ flexGrow: 0 }}
            contentContainerStyle={{
              paddingHorizontal: espaciado.md + 2,
              paddingVertical: espaciado.sm,
            }}
          >
            {QUE.map(({ que, icono, tono }, i) => (
              <Fragment key={que}>
                {i === 0 ? null : (
                  <View style={[styles.raya, { backgroundColor: colores.separador }]} />
                )}
                <Pulsable
                  onPress={() => alElegir(que)}
                  accessibilityLabel={t(`crear.${que}.titulo`)}
                  accessibilityHint={t(`crear.${que}.detalle`)}
                  estiloInterior={[
                    styles.fila,
                    { gap: espaciado.sm + espaciado.xs, paddingVertical: espaciado.sm + 3 },
                  ]}
                >
                  <EmblemaLleno icono={icono} tono={tono} />
                  <View style={{ flex: 1 }}>
                    <Texto nivel="boton">{t(`crear.${que}.titulo`)}</Texto>
                    <Texto nivel="nota" tono="secundario">
                      {t(`crear.${que}.detalle`)}
                    </Texto>
                  </View>
                  <Icono nombre="seguir" color={colores.textoSecundario} tamano={20} />
                </Pulsable>
              </Fragment>
            ))}
          </ScrollView>
        </View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  tarjeta: {
    position: 'absolute',
    left: BARRA_PESTANAS.margenLateral,
    right: BARRA_PESTANAS.margenLateral,
    maxWidth: BARRA_PESTANAS.anchoMaximo,
    marginHorizontal: 'auto',
    // Lo que sobra por arriba es del fondo, y tocarlo cierra.
    justifyContent: 'flex-end',
    pointerEvents: 'box-none',
  },
  fila: { flexDirection: 'row', alignItems: 'center' },
  raya: { height: StyleSheet.hairlineWidth },
});
