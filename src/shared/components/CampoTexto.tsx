// Campo de texto del Design System. Cuatro estados: normal, activo, error y
// deshabilitado (Documento 3).
//
// El mensaje de error se anuncia al lector de pantalla y no depende solo del
// color del borde.
import { useState, type ReactNode } from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { Texto } from '@shared/components/Texto';
import { registrarActividad } from '@shared/services/seguridad/actividad';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

export interface PropsCampoTexto extends Omit<TextInputProps, 'style' | 'editable'> {
  /** Ya traducida por quien llama. */
  readonly etiqueta: string;
  /** Mensaje de error ya traducido; su presencia activa el estado de error. */
  readonly error?: string;
  readonly ayuda?: string;
  readonly deshabilitado?: boolean;
  /** Un botón pequeño dentro del campo, a la derecha. Solo en los de una línea. */
  readonly accesorio?: ReactNode;
}

export function CampoTexto({
  etiqueta,
  error,
  ayuda,
  deshabilitado = false,
  accesorio,
  onFocus,
  onBlur,
  onChangeText,
  ...resto
}: PropsCampoTexto) {
  const tema = useTema();
  const [activo, setActivo] = useState(false);

  const hayError = error !== undefined && error.length > 0;
  const colorBorde = hayError
    ? tema.colores.error
    : activo
      ? tema.colores.acento
      : tema.colores.separador;

  return (
    <View style={{ gap: tema.espaciado.xs }}>
      <Texto nivel="etiqueta" tono="secundario">
        {etiqueta}
      </Texto>

      <View>
        <TextInput
          {...resto}
          editable={!deshabilitado}
          onChangeText={(texto) => {
            // Escribir es usar la aplicación, y las teclas no llegan como toques.
            registrarActividad();
            onChangeText?.(texto);
          }}
          onFocus={(evento) => {
            setActivo(true);
            onFocus?.(evento);
          }}
          onBlur={(evento) => {
            setActivo(false);
            onBlur?.(evento);
          }}
          accessibilityLabel={etiqueta}
          {...(hayError ? { accessibilityHint: error } : {})}
          placeholderTextColor={tema.colores.textoTenue}
          keyboardAppearance={tema.esOscuro ? 'dark' : 'light'}
          style={[
            styles.campo,
            // Android centra el texto en vertical, también en los de varias líneas.
            resto.multiline === true ? styles.variasLineas : null,
            {
              borderColor: colorBorde,
              borderRadius: tema.radios.md,
              backgroundColor: tema.colores.cristal,
              color: tema.colores.textoPrincipal,
              paddingHorizontal: tema.espaciado.md,
              ...(accesorio === undefined
                ? {}
                : { paddingRight: AREA_TACTIL_MINIMA + tema.espaciado.xs }),
              paddingVertical: tema.espaciado.sm + tema.espaciado.xs,
              // iOS no hace caso de `numberOfLines`: sin un alto propio, un campo
              // para contar algo largo nace del tamaño de una palabra.
              minHeight:
                resto.multiline === true
                  ? tema.tipografia.escala.texto.alturaLinea * (resto.numberOfLines ?? 3) +
                    tema.espaciado.lg
                  : AREA_TACTIL_MINIMA + tema.espaciado.sm,
              fontSize: tema.tipografia.escala.texto.tamano,
              fontFamily: tema.tipografia.familias.texto,
              opacity: deshabilitado ? 0.5 : 1,
            },
          ]}
        />
        {accesorio === undefined ? null : <View style={styles.accesorio}>{accesorio}</View>}
      </View>

      {hayError ? (
        <Texto nivel="nota" tono="error" accessibilityLiveRegion="polite">
          {error}
        </Texto>
      ) : ayuda === undefined ? null : (
        <Texto nivel="nota" tono="tenue">
          {ayuda}
        </Texto>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  campo: { borderWidth: 1 },
  variasLineas: { textAlignVertical: 'top' },
  accesorio: { position: 'absolute', right: 0, top: 0, bottom: 0, justifyContent: 'center' },
});
