// Lo que se puede hacer con lo que se está mirando y no se hace cada día. Sale del botón
// «…» de la cabecera, debajo de él.
//
// Va dentro de la pantalla y no en una ventana del sistema: una ventana se quedaría por
// encima del bloqueo.
import { Fragment } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icono, type NombreIcono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

export interface AccionDeMenu {
  readonly icono: NombreIcono;
  /** Ya traducida por quien llama. */
  readonly etiqueta: string;
  readonly alPulsar: () => void;
  /** Quita o termina algo. */
  readonly destructivo?: boolean;
}

export interface PropsMenuDeCabecera {
  readonly acciones: readonly AccionDeMenu[];
  readonly alCerrar: () => void;
  /** Donde acaban los botones de la cabecera. */
  readonly arriba: number;
  readonly lateral: number;
}

export function MenuDeCabecera({ acciones, alCerrar, arriba, lateral }: PropsMenuDeCabecera) {
  const { colores, espaciado, radios } = useTema();
  return (
    <View
      accessibilityViewIsModal
      onAccessibilityEscape={alCerrar}
      style={[StyleSheet.absoluteFill, styles.encima]}
    >
      <Pressable
        onPress={alCerrar}
        // Quien no ve la pantalla cierra con el gesto de volver, o eligiendo.
        accessible={false}
        style={StyleSheet.absoluteFill}
      />
      <View
        style={{
          position: 'absolute',
          top: arriba,
          right: lateral,
          minWidth: 220,
          maxWidth: 320,
          paddingHorizontal: espaciado.md,
          paddingVertical: espaciado.xs,
          borderRadius: radios.lg,
          backgroundColor: colores.fondoElevado,
          boxShadow: colores.sombraFlotante,
        }}
      >
        {acciones.map(({ icono, etiqueta, alPulsar, destructivo = false }, i) => (
          <Fragment key={etiqueta}>
            {i === 0 ? null : (
              <View
                style={{ height: StyleSheet.hairlineWidth, backgroundColor: colores.separador }}
              />
            )}
            <Pulsable
              onPress={() => {
                alCerrar();
                alPulsar();
              }}
              accessibilityLabel={etiqueta}
              estiloInterior={{
                minHeight: AREA_TACTIL_MINIMA + espaciado.xs,
                flexDirection: 'row',
                alignItems: 'center',
                gap: espaciado.sm + espaciado.xs,
              }}
            >
              <Icono
                nombre={icono}
                color={destructivo ? colores.error : colores.textoPrincipal}
                tamano={19}
              />
              <Texto
                nivel="boton"
                tono={destructivo ? 'error' : 'principal'}
                style={{ flexShrink: 1 }}
              >
                {etiqueta}
              </Texto>
            </Pulsable>
          </Fragment>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({ encima: { zIndex: 2 } });
