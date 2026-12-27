// La tarjeta destacada: azul profundo, para lo primero que se mira al abrir.
//
// Una por pantalla. Se pulsa entera; lo que parece un botón dentro es una
// señal de a dónde lleva, no un segundo botón.
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';

import { Icono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

export interface PropsPortada {
  /** Encima del título, en pequeño. */
  readonly rotulo: string;
  readonly titulo: string;
  readonly detalle?: string;
  /** Lo que pasa al pulsarla. */
  readonly invitacion: string;
  readonly alPulsar: () => void;
}

/** Círculos que asoman por la esquina. Se intuyen; si se ven, sobran. */
const ONDAS = [260, 180, 100] as const;

export function Portada({ rotulo, titulo, detalle, invitacion, alPulsar }: PropsPortada) {
  const tema = useTema();
  const { colores, espaciado, radios } = tema;
  const esquinas = { borderRadius: radios.xl };

  return (
    <Pulsable
      onPress={alPulsar}
      accessibilityLabel={titulo}
      accessibilityHint={detalle === undefined ? invitacion : `${detalle} ${invitacion}`}
      estiloInterior={[esquinas, { boxShadow: colores.sombraFlotante }]}
    >
      <View style={[esquinas, styles.recorte]}>
        <LinearGradient
          colors={colores.degradadoPortada}
          start={{ x: 0, y: 0 }}
          end={{ x: 0.7, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        {ONDAS.map((lado) => (
          <View
            key={lado}
            style={{
              position: 'absolute',
              width: lado,
              height: lado,
              right: -lado / 2 + espaciado.lg,
              top: -lado / 2 + espaciado.lg,
              borderRadius: radios.completo,
              borderWidth: 1,
              borderColor: colores.cristalPortada,
            }}
          />
        ))}

        <View style={{ padding: espaciado.lg, gap: espaciado.sm }}>
          <View style={[styles.fila, { gap: espaciado.sm }]}>
            <View
              style={{
                width: 18,
                height: 2,
                borderRadius: radios.completo,
                backgroundColor: colores.doradoPortada,
              }}
            />
            <Texto nivel="etiqueta" tono="sobrePortadaSecundario">
              {rotulo}
            </Texto>
          </View>
          <Texto nivel="tituloSecundario" espiritual tono="sobrePortada">
            {titulo}
          </Texto>
          {detalle === undefined ? null : (
            <Texto nivel="texto" tono="sobrePortadaSecundario">
              {detalle}
            </Texto>
          )}
          <View
            style={[
              styles.fila,
              styles.invitacion,
              {
                gap: espaciado.xs,
                marginTop: espaciado.md,
                paddingVertical: espaciado.sm + 2,
                paddingLeft: espaciado.md,
                paddingRight: espaciado.sm + espaciado.xs,
                borderRadius: radios.completo,
                backgroundColor: colores.cristalPortada,
                borderColor: colores.cristalPortada,
              },
            ]}
          >
            <Texto nivel="etiqueta" tono="sobrePortada">
              {invitacion}
            </Texto>
            <Icono nombre="seguir" color={colores.sobrePortada} tamano={18} />
          </View>
        </View>
      </View>
    </Pulsable>
  );
}

const styles = StyleSheet.create({
  recorte: { overflow: 'hidden' },
  fila: { flexDirection: 'row', alignItems: 'center' },
  invitacion: { alignSelf: 'flex-start', borderWidth: 1 },
});
