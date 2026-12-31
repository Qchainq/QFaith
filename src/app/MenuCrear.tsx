// Lo que sale al tocar el «+»: todo lo que se puede empezar, desde cualquier sitio.
//
// Lo del dinero va junto bajo su nombre: suelto entre lo demás, un gasto y un ingreso no decían que
// aquí se llevan las cuentas.
//
// Va dentro de la pantalla y no en una ventana del sistema: una ventana se quedaría por
// encima del bloqueo.
import { BlurView } from 'expo-blur';
import { Fragment, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ASPECTO_DE_CREABLE, ASPECTO_DE_MODULO } from '@modules/inicio/components/aspectoDeModulos';
import { PorApuntar } from '@modules/inicio/components/PorApuntar';
import { CREABLES, DE_LAS_CUENTAS, type Creable } from '@modules/inicio/models/creables';
import { EmblemaLleno, MEDIDAS } from '@shared/components/Emblema';
import { Icono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Texto } from '@shared/components/Texto';
import { useAtras } from '@shared/navigation/atras';
import { useMarco } from '@shared/state/estadoMarco';
import { BARRA_PESTANAS } from '@shared/theme/dimensiones';
import { useTema } from '@shared/theme/ProveedorTema';
import { useMovimientoReducido } from '@shared/theme/useMovimientoReducido';

type DelDinero = (typeof DE_LAS_CUENTAS)[number];
/** Las cuentas son un sitio, y no algo que se empiece: también se viene a mirarlas. */
export type DelMenu = Creable | 'finanzas';

const esDelDinero = (que: Creable): que is DelDinero => que === 'gasto' || que === 'ingreso';
/** Donde iría el primero del dinero van sus cuentas, con los dos dentro. */
const FILAS = CREABLES.flatMap((que): readonly Exclude<DelMenu, DelDinero>[] =>
  que === DE_LAS_CUENTAS[0] ? ['finanzas'] : esDelDinero(que) ? [] : [que],
);

export interface PropsMenuCrear {
  readonly alElegir: (que: DelMenu) => void;
  readonly alCerrar: () => void;
  /** Donde empieza la barra, que se queda a la vista. */
  readonly abajo: number;
}

export function MenuCrear({ alElegir, alCerrar, abajo }: PropsMenuCrear) {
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
            {FILAS.map((que, i) => (
              <Fragment key={que}>
                {i === 0 ? null : (
                  <View style={[styles.raya, { backgroundColor: colores.separador }]} />
                )}
                <FilaDelMenu que={que} alPulsar={() => alElegir(que)} />
                {que === 'finanzas' ? (
                  <View
                    style={{
                      // Debajo de su nombre, y no de su dibujo: son suyos.
                      paddingLeft: MEDIDAS.normal.lado + espaciado.sm + espaciado.xs,
                      paddingBottom: espaciado.sm + espaciado.xs,
                    }}
                  >
                    <PorApuntar cuales={DE_LAS_CUENTAS} alApuntar={alElegir} />
                  </View>
                ) : null}
              </Fragment>
            ))}
          </ScrollView>
        </View>
      </Animated.View>
    </Animated.View>
  );
}

function FilaDelMenu({
  que,
  alPulsar,
}: {
  readonly que: Exclude<DelMenu, DelDinero>;
  readonly alPulsar: () => void;
}) {
  const { t } = useTranslation();
  const { colores, espaciado } = useTema();
  const { icono, tono } = que === 'finanzas' ? ASPECTO_DE_MODULO.finanzas : ASPECTO_DE_CREABLE[que];
  // El módulo se llama igual en la puerta y dentro.
  const titulo = t(que === 'finanzas' ? 'finanzas.titulo' : `crear.${que}.titulo`);
  const detalle = t(`crear.${que}.detalle`);
  return (
    <Pulsable
      onPress={alPulsar}
      accessibilityLabel={titulo}
      accessibilityHint={detalle}
      estiloInterior={[
        styles.fila,
        { gap: espaciado.sm + espaciado.xs, paddingVertical: espaciado.sm + 3 },
      ]}
    >
      <EmblemaLleno icono={icono} tono={tono} />
      <View style={{ flex: 1 }}>
        <Texto nivel="boton">{titulo}</Texto>
        <Texto nivel="nota" tono="secundario">
          {detalle}
        </Texto>
      </View>
      <Icono nombre="seguir" color={colores.textoSecundario} tamano={20} />
    </Pulsable>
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
