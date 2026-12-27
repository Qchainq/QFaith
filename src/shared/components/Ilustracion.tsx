// Ilustración del Design System: un icono en el centro de unos círculos, con un
// punto dorado en órbita. Minimalista y siempre la misma (Documento 3).
import { View } from 'react-native';

import { Icono, type NombreIcono } from '@shared/components/Icono';
import { useTema } from '@shared/theme/ProveedorTema';
import type { NombreTinte } from '@shared/theme/tokens';

export interface PropsIlustracion {
  readonly icono: NombreIcono;
  readonly tinte?: NombreTinte;
  readonly tamano?: 'normal' | 'grande';
}

export function Ilustracion({ icono, tinte = 'acento', tamano = 'normal' }: PropsIlustracion) {
  const tema = useTema();
  const { fondo, color } = tema.colores.tintes[tinte];
  const lado = tamano === 'grande' ? 208 : 136;

  const circulo = (parte: number) => ({
    position: 'absolute' as const,
    width: lado * parte,
    height: lado * parte,
    borderRadius: tema.radios.completo,
  });

  return (
    <View
      style={{ width: lado, height: lado, alignItems: 'center', justifyContent: 'center' }}
      // Adorno: lo que hay que saber lo dice el texto de al lado.
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <View style={[circulo(1), { borderWidth: 1, borderColor: tema.colores.separador }]} />
      <View style={[circulo(0.76), { backgroundColor: fondo, opacity: 0.55 }]} />
      <View
        style={[circulo(0.48), { backgroundColor: fondo, boxShadow: tema.colores.sombraTarjeta }]}
      />
      <Icono nombre={icono} color={color} tamano={lado * 0.19} />
      <View
        style={{
          position: 'absolute',
          // Sobre la línea de fuera, arriba a la derecha.
          top: lado * 0.146 - 5,
          right: lado * 0.146 - 5,
          width: 10,
          height: 10,
          borderRadius: tema.radios.completo,
          backgroundColor: tema.colores.espiritual,
        }}
      />
    </View>
  );
}
