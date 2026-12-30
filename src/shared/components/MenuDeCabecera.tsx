// Lo que se puede hacer con lo que se está mirando y no se hace cada día. Sale del botón
// «…» de la cabecera, debajo de él.
//
// Va dentro de la pantalla y no en una ventana del sistema: una ventana se quedaría por
// encima del bloqueo.
import { Fragment } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { Icono, type NombreIcono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { SiNoCabe } from '@shared/components/SiNoCabe';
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
  /** Lo que tapan la barra de pestañas y la franja del sistema. */
  readonly abajo: number;
  readonly lateral: number;
}

export function MenuDeCabecera({
  acciones,
  alCerrar,
  arriba,
  abajo,
  lateral,
}: PropsMenuDeCabecera) {
  const { colores, espaciado, radios } = useTema();
  const { height } = useWindowDimensions();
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
          maxHeight: height - arriba - abajo,
          minWidth: 220,
          maxWidth: 320,
          paddingHorizontal: espaciado.md,
          paddingVertical: espaciado.xs,
          borderRadius: radios.lg,
          backgroundColor: colores.fondoElevado,
          boxShadow: colores.sombraFlotante,
        }}
      >
        <SiNoCabe arriba={espaciado.xs} lados={espaciado.md} abajo={espaciado.xs} radio={radios.lg}>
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
        </SiNoCabe>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({ encima: { zIndex: 2 } });
