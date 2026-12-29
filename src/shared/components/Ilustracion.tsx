// Ilustración del Design System: un icono en el centro de un círculo, con un punto en
// órbita. Es el mismo arco del sol de la bienvenida, cerrado (Documento 3).
import { View } from 'react-native';

import { Icono, type NombreIcono } from '@shared/components/Icono';
import { useTema } from '@shared/theme/ProveedorTema';
import type { NombreTinte } from '@shared/theme/tokens';

/** `suelta`: sin su círculo de color, para un dibujo que ya va lleno. */
const LADOS = { suelta: 88, pequena: 112, normal: 160 } as const;

export interface PropsIlustracion {
  readonly icono: NombreIcono;
  readonly tinte?: NombreTinte;
  readonly tamano?: keyof typeof LADOS;
  /** El dibujo, en el dorado del sol: no lleva nada que haya que leer. */
  readonly vivo?: boolean;
}

export function Ilustracion({
  icono,
  tinte = 'acento',
  tamano = 'normal',
  vivo = false,
}: PropsIlustracion) {
  const { colores, radios } = useTema();
  const { fondo, color } = colores.tintes[tinte];
  const lado = LADOS[tamano];
  const suelta = tamano === 'suelta';
  const punto = lado * (suelta ? 0.18 : 0.115);

  return (
    <View
      style={{ width: lado, height: lado, alignItems: 'center', justifyContent: 'center' }}
      // Adorno: lo que hay que saber lo dice el texto de al lado.
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <View
        style={{
          position: 'absolute',
          width: lado,
          height: lado,
          borderRadius: radios.completo,
          borderWidth: 1,
          borderColor: colores.campoBorde,
          opacity: 0.55,
        }}
      />
      {suelta ? null : (
        <View
          style={{
            position: 'absolute',
            width: lado * 0.72,
            height: lado * 0.72,
            borderRadius: radios.completo,
            backgroundColor: fondo,
          }}
        />
      )}
      {/* Dentro de una vista: en la web, un dibujo suelto queda debajo de lo de detrás. */}
      <View>
        <Icono
          nombre={icono}
          color={vivo ? colores.doradoVivo : color}
          tamano={lado * (suelta ? 0.68 : vivo ? 0.42 : 0.32)}
        />
      </View>
      <View
        style={{
          position: 'absolute',
          // Sobre la línea de fuera, arriba a la derecha.
          top: lado * 0.146 - punto / 2,
          right: lado * 0.146 - punto / 2,
          width: punto,
          height: punto,
          borderRadius: radios.completo,
          backgroundColor: tinte === 'dorado' ? colores.tonos.arcilla.cabecera : colores.espiritual,
        }}
      />
    </View>
  );
}
