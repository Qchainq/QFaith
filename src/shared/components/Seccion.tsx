// Un bloque de una pantalla, con su título y, si hace falta, una acción al lado.
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Pulsable } from '@shared/components/Pulsable';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

export interface PropsSeccion {
  readonly titulo: string;
  readonly descripcion?: string;
  readonly accion?: { readonly etiqueta: string; readonly alPulsar: () => void };
  readonly children: ReactNode;
}

export function Seccion({ titulo, descripcion, accion, children }: PropsSeccion) {
  const tema = useTema();
  return (
    <View style={{ gap: tema.espaciado.sm + tema.espaciado.xs }}>
      <View>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: tema.espaciado.md,
          }}
        >
          <Texto nivel="subtitulo" accessibilityRole="header" style={{ flexShrink: 1 }}>
            {titulo}
          </Texto>
          {accion === undefined ? null : (
            <Pulsable
              onPress={accion.alPulsar}
              accessibilityLabel={accion.etiqueta}
              hitSlop={(AREA_TACTIL_MINIMA - tema.tipografia.escala.etiqueta.alturaLinea) / 2}
            >
              <Texto nivel="etiqueta" tono="acento">
                {accion.etiqueta}
              </Texto>
            </Pulsable>
          )}
        </View>
        {descripcion === undefined ? null : (
          <Texto nivel="nota" tono="secundario">
            {descripcion}
          </Texto>
        )}
      </View>
      {children}
    </View>
  );
}
