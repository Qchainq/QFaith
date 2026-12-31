// Una línea de color que lleva a otro sitio que tiene que ver con este.
import { View } from 'react-native';

import { Icono, type NombreIcono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';
import type { NombreTinte } from '@shared/theme/tokens';

export interface PropsAtajo {
  readonly icono: NombreIcono;
  /** Ya traducido por quien llama. */
  readonly texto: string;
  readonly tinte?: NombreTinte;
  /** Con otro al lado: aprieta los márgenes, y el rótulo se queda en un renglón. */
  readonly estrecho?: boolean;
  readonly alPulsar: () => void;
}

/** Lo que ocupa uno estrecho además de su rótulo, y hasta dónde puede encoger la letra. */
export const ATAJO_ESTRECHO = {
  relleno: 12,
  hueco: 8,
  icono: 20,
  flecha: 16,
  sinRotulo: 12 * 2 + 20 + 8 * 2 + 16,
  escalaMinima: 0.85,
} as const;

export function Atajo({ icono, texto, tinte = 'acento', estrecho = false, alPulsar }: PropsAtajo) {
  const { colores, espaciado, radios } = useTema();
  const { fondo, color } = colores.tintes[tinte];
  return (
    <Pulsable
      onPress={alPulsar}
      accessibilityLabel={texto}
      estiloInterior={{
        minHeight: 52,
        flexDirection: 'row',
        alignItems: 'center',
        gap: estrecho ? ATAJO_ESTRECHO.hueco : espaciado.sm + espaciado.xs,
        paddingHorizontal: estrecho ? ATAJO_ESTRECHO.relleno : espaciado.md + 2,
        paddingVertical: espaciado.sm,
        borderRadius: radios.lg,
        backgroundColor: fondo,
      }}
    >
      {/* Lo que cede cuando falta sitio es el rótulo: un dibujo encogido no se reconoce. */}
      <View style={{ flexShrink: 0 }}>
        <Icono nombre={icono} color={color} tamano={ATAJO_ESTRECHO.icono} />
      </View>
      <Texto
        nivel="etiqueta"
        {...(estrecho
          ? {
              numberOfLines: 1,
              adjustsFontSizeToFit: true,
              minimumFontScale: ATAJO_ESTRECHO.escalaMinima,
            }
          : {})}
        // Todo el ancho que quede, y ni un punto más: la flecha va siempre pegada a la derecha.
        style={{ color, flex: 1, minWidth: 0 }}
      >
        {texto}
      </Texto>
      <View style={{ flexShrink: 0 }}>
        <Icono nombre="seguir" color={color} tamano={estrecho ? ATAJO_ESTRECHO.flecha : 20} />
      </View>
    </Pulsable>
  );
}
