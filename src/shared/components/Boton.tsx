// Botón del Design System. Tres variantes y ninguna más (Documento 3):
// primario, secundario y texto. Todas comparten altura, radio, tipografía y
// animación, así que un botón nuevo se resuelve eligiendo variante, nunca
// escribiendo estilos sueltos.
import { LinearGradient } from 'expo-linear-gradient';
import {
  ActivityIndicator,
  StyleSheet,
  View,
  type AccessibilityProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { Icono, type NombreIcono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

export type VarianteBoton = 'primario' | 'secundario' | 'texto';

/** Lo que ocupa un botón de una línea. La pantalla lo reserva bajo una lista. */
export const ALTO_BOTON = AREA_TACTIL_MINIMA + 8;

export interface PropsBoton extends Pick<AccessibilityProps, 'accessibilityHint'> {
  /** Ya traducido por quien llama: aquí nunca se escribe texto literal. */
  readonly etiqueta: string;
  readonly onPress: () => void;
  readonly variante?: VarianteBoton;
  readonly icono?: NombreIcono;
  /** Detrás del texto: hacia dónde lleva. */
  readonly iconoFinal?: NombreIcono;
  /** Quita o termina algo. Cambia el color, no la forma: sigue siendo el mismo. */
  readonly destructivo?: boolean;
  readonly deshabilitado?: boolean;
  readonly cargando?: boolean;
  readonly estilo?: StyleProp<ViewStyle>;
}

export function Boton({
  etiqueta,
  onPress,
  variante = 'primario',
  icono,
  iconoFinal,
  destructivo = false,
  deshabilitado = false,
  cargando = false,
  estilo,
  accessibilityHint,
}: PropsBoton) {
  const tema = useTema();
  const inactivo = deshabilitado || cargando;

  const { colores } = tema;
  const colorTexto =
    variante === 'primario'
      ? colores.acentoContraste
      : destructivo
        ? colores.error
        : colores.acento;
  const fondo =
    variante === 'secundario' ? colores.tintes[destructivo ? 'error' : 'acento'].fondo : undefined;

  const esquinas = { borderRadius: tema.radios.xl };

  return (
    <Pulsable
      onPress={onPress}
      disabled={inactivo}
      accessibilityLabel={etiqueta}
      accessibilityState={{ disabled: inactivo, busy: cargando }}
      {...(accessibilityHint === undefined ? {} : { accessibilityHint })}
      estilo={estilo}
      estiloInterior={[
        styles.base,
        esquinas,
        {
          paddingHorizontal: tema.espaciado.lg,
          paddingVertical: tema.espaciado.sm,
          // El estado deshabilitado no depende solo del color: además del
          // tono, el lector de pantalla lo anuncia.
          opacity: inactivo ? 0.5 : 1,
        },
        fondo === undefined ? null : { backgroundColor: fondo },
        variante === 'primario' && !inactivo ? { boxShadow: colores.sombraBoton } : null,
      ]}
    >
      {variante === 'primario' ? (
        <LinearGradient
          colors={colores.degradadoBoton}
          style={[StyleSheet.absoluteFill, esquinas, { pointerEvents: 'none' }]}
        />
      ) : null}
      <View style={[styles.contenido, { gap: tema.espaciado.sm }]}>
        {cargando ? (
          <ActivityIndicator color={colorTexto} accessibilityElementsHidden />
        ) : (
          <>
            {icono === undefined ? null : <Icono nombre={icono} color={colorTexto} tamano={19} />}
            {/* Centrado también cuando ocupa dos líneas: en otro idioma, o con
                la letra grande, le pasa a cualquiera. */}
            <Texto nivel="boton" style={[styles.texto, { color: colorTexto }]}>
              {etiqueta}
            </Texto>
            {iconoFinal === undefined ? null : (
              <Icono nombre={iconoFinal} color={colorTexto} tamano={19} />
            )}
          </>
        )}
      </View>
    </Pulsable>
  );
}

const styles = StyleSheet.create({
  base: { minHeight: ALTO_BOTON, justifyContent: 'center' },
  contenido: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  texto: { textAlign: 'center', flexShrink: 1 },
});
