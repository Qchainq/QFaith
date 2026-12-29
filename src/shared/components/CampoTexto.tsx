// Campo de texto del Design System. Cuatro estados: normal, activo, error y
// deshabilitado (Documento 3).
//
// El mensaje de error se anuncia al lector de pantalla y no depende solo del
// color del borde.
import { useState, type ReactNode } from 'react';
import { StyleSheet, TextInput, View, type TextInputProps, type TextStyle } from 'react-native';

import { Icono, type NombreIcono } from '@shared/components/Icono';
import { cajaDeCampo } from '@shared/components/cajaDeCampo';
import { Rotulo } from '@shared/components/Rotulo';
import { letraMaximaDe, Texto } from '@shared/components/Texto';
import { registrarActividad } from '@shared/services/seguridad/actividad';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

export interface PropsCampoTexto extends Omit<TextInputProps, 'style' | 'editable'> {
  /** Ya traducida por quien llama. */
  readonly etiqueta: string;
  /** Mensaje de error ya traducido; su presencia activa el estado de error. */
  readonly error?: string;
  readonly ayuda?: string;
  /** Lo dice al lado del nombre. */
  readonly opcional?: boolean;
  /** Como en una hoja: con letra de lectura, sin caja y sin rótulo a la vista. */
  readonly enLaHoja?: 'titulo' | 'texto';
  /** Una píldora sola, que dice dentro lo que se escribe en ella: buscar, o contar algo. */
  readonly enPildora?: NombreIcono | 'sinIcono';
  readonly deshabilitado?: boolean;
  /** Un botón pequeño dentro del campo, a la derecha. Solo en los de una línea. */
  readonly accesorio?: ReactNode;
}

export function CampoTexto({
  etiqueta,
  error,
  ayuda,
  opcional = false,
  enLaHoja,
  enPildora,
  deshabilitado = false,
  accesorio,
  onFocus,
  onBlur,
  onChangeText,
  ...resto
}: PropsCampoTexto) {
  const tema = useTema();
  const { delCampo, enLaCabecera } = tema;
  // En la cabecera va en la fila de los botones, y es igual de alto que ellos.
  const altoDePildora = enLaCabecera ? AREA_TACTIL_MINIMA : 52;
  const [activo, setActivo] = useState(false);

  const hayError = error !== undefined && error.length > 0;
  const suelto = enLaHoja !== undefined;
  const nivel = enLaHoja === 'titulo' ? 'tituloPrincipal' : suelto ? 'lectura' : 'texto';
  const escala = tema.tipografia.escala[nivel];
  const letra: TextStyle = {
    color: delCampo.textoPrincipal,
    fontSize: escala.tamano,
    fontFamily: suelto ? tema.tipografia.familias.titular : tema.tipografia.familias.texto,
    ...(suelto ? { fontWeight: escala.peso, lineHeight: escala.alturaLinea } : {}),
    ...(enLaHoja === 'titulo'
      ? { letterSpacing: tema.tipografia.entreLetras.tituloPrincipal }
      : {}),
  };

  return (
    <View style={{ gap: tema.espaciado.sm - 2 }}>
      {suelto || enPildora !== undefined ? null : <Rotulo texto={etiqueta} opcional={opcional} />}

      <View>
        <TextInput
          // El lector de pantalla dice que es para buscar: esa pantalla no tiene más título.
          {...(enPildora === 'buscar' ? { accessibilityRole: 'search' as const } : {})}
          maxFontSizeMultiplier={letraMaximaDe(nivel)}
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
          placeholderTextColor={delCampo.textoTenue}
          keyboardAppearance={tema.esOscuro ? 'dark' : 'light'}
          style={[
            // Android centra el texto en vertical, también en los de varias líneas.
            resto.multiline === true ? styles.variasLineas : null,
            suelto
              ? styles.suelto
              : cajaDeCampo(tema, hayError ? 'error' : activo ? 'activo' : 'normal'),
            letra,
            enPildora === undefined
              ? null
              : {
                  borderRadius: tema.radios.xl,
                  paddingLeft: enPildora === 'sinIcono' ? tema.espaciado.ml : tema.espaciado.xxl,
                  ...(enLaCabecera
                    ? { minHeight: altoDePildora, paddingVertical: 8 }
                    : { paddingVertical: 15 }),
                  ...(activo || hayError ? {} : { borderColor: delCampo.fichaBorde }),
                  boxShadow: delCampo.fichaSombra,
                },
            {
              ...(accesorio === undefined
                ? {}
                : { paddingRight: AREA_TACTIL_MINIMA + tema.espaciado.xs }),
              // iOS no hace caso de `numberOfLines`: sin un alto propio, un campo
              // para contar algo largo nace del tamaño de una palabra.
              ...(resto.multiline === true
                ? {
                    minHeight:
                      escala.alturaLinea * (resto.numberOfLines ?? 3) +
                      (suelto ? 0 : tema.espaciado.lg + tema.espaciado.xs),
                  }
                : {}),
              opacity: deshabilitado ? 0.5 : 1,
            },
          ]}
        />
        {enPildora === undefined || enPildora === 'sinIcono' ? null : (
          <View style={[styles.icono, { height: altoDePildora }]}>
            <Icono nombre={enPildora} color={delCampo.acento} tamano={18} />
          </View>
        )}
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
  // Sin caja no hay relleno: el cursor cae donde empieza lo escrito.
  suelto: { padding: 0 },
  variasLineas: { textAlignVertical: 'top' },
  icono: {
    position: 'absolute',
    left: 19,
    top: 0,
    justifyContent: 'center',
    pointerEvents: 'none',
  },
  accesorio: { position: 'absolute', right: 0, top: 0, bottom: 0, justifyContent: 'center' },
});
