// Algo que se mira un momento sobre la pantalla, sin salir de ella.
//
// Va dentro de la pantalla y no en una ventana del sistema: una ventana se
// quedaría por encima del bloqueo.
import { useMemo, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, StyleSheet, View } from 'react-native';

import { BotonesDeCabecera } from '@shared/components/BotonesDeCabecera';
import { HojaInferior } from '@shared/components/HojaInferior';
import { ContextoHuecos, type Huecos } from '@shared/components/huecos';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

export interface Encima {
  /** Ya traducido por quien llama. */
  readonly titulo: string;
  readonly contenido: ReactNode;
  readonly alCerrar: () => void;
  /** Lo que ocupa, abajo, y lo demás se intuye detrás. Sin decirlo, la pantalla entera. */
  readonly comoHoja?: boolean;
}

export interface PropsCapaEncima extends Encima {
  readonly arriba: number;
  /** Lo que tapan la barra de pestañas y la franja del sistema. */
  readonly abajo: number;
  readonly lateral: number;
}

export function CapaEncima({
  titulo,
  contenido,
  alCerrar,
  comoHoja = false,
  arriba,
  abajo,
  lateral,
}: PropsCapaEncima) {
  const { t } = useTranslation();
  const { colores, espaciado } = useTema();
  const huecos = useMemo<Huecos>(() => ({ lateral, reservado: abajo }), [lateral, abajo]);
  if (comoHoja) {
    return (
      <KeyboardAvoidingView
        // Una hoja también puede tener dónde escribir.
        behavior="padding"
        keyboardVerticalOffset={-abajo}
        accessibilityViewIsModal
        style={[StyleSheet.absoluteFill, { backgroundColor: colores.velo, zIndex: 2 }]}
      >
        <View
          style={[
            styles.abajo,
            { paddingTop: arriba, paddingBottom: abajo, paddingHorizontal: lateral },
          ]}
        >
          <HojaInferior titulo={titulo} alCerrar={alCerrar}>
            {contenido}
          </HojaInferior>
        </View>
      </KeyboardAvoidingView>
    );
  }
  return (
    // Lo de dentro puede tener dónde escribir: sin apartarse, el teclado taparía lo último.
    <KeyboardAvoidingView
      behavior="padding"
      // El teclado tapa también lo que ya se deja libre abajo.
      keyboardVerticalOffset={-abajo}
      accessibilityViewIsModal
      onAccessibilityEscape={alCerrar}
      style={[StyleSheet.absoluteFill, { backgroundColor: colores.fondo, zIndex: 2 }]}
    >
      <View
        style={{
          flex: 1,
          paddingTop: arriba,
          paddingBottom: abajo,
          paddingHorizontal: lateral,
          gap: espaciado.ml,
        }}
      >
        <View style={[styles.cabecera, { gap: espaciado.md }]}>
          <Texto
            nivel="subtitulo"
            accessibilityRole="header"
            numberOfLines={2}
            style={styles.titulo}
          >
            {titulo}
          </Texto>
          <BotonesDeCabecera
            botones={[{ icono: 'cerrar', etiqueta: t('comun.cerrar'), alPulsar: alCerrar }]}
          />
        </View>
        <View style={styles.cuerpo}>
          <ContextoHuecos.Provider value={huecos}>{contenido}</ContextoHuecos.Provider>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  cabecera: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  titulo: { flexShrink: 1 },
  cuerpo: { flex: 1 },
  abajo: { flex: 1, justifyContent: 'flex-end' },
});
