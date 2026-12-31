// Un bloque de una pantalla, con su título y, si hace falta, una acción al lado.
import type { ReactNode } from 'react';
import { useWindowDimensions, View } from 'react-native';

import { Icono, type NombreIcono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Texto } from '@shared/components/Texto';
import { esLetraGrande } from '@shared/theme/dimensiones';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

export interface PropsSeccion {
  readonly titulo: string;
  readonly descripcion?: string;
  readonly accion?: {
    readonly etiqueta: string;
    /** Cómo se lee en voz alta, si lo escrito no basta. */
    readonly nombre?: string;
    readonly icono?: NombreIcono;
    readonly alPulsar: () => void;
  };
  readonly children: ReactNode;
}

export function Seccion({ titulo, descripcion, accion, children }: PropsSeccion) {
  const tema = useTema();
  const letraGrande = esLetraGrande(useWindowDimensions().fontScale);
  return (
    <View style={{ gap: tema.espaciado.sm + tema.espaciado.xs }}>
      <View>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            // Si no cabe al lado, debajo: el título se quedaría en una palabra por renglón.
            flexWrap: letraGrande ? 'wrap' : 'nowrap',
            columnGap: tema.espaciado.md,
            rowGap: tema.espaciado.sm,
          }}
        >
          <Texto nivel="subtitulo" accessibilityRole="header" style={{ flexShrink: 1 }}>
            {titulo}
          </Texto>
          {accion === undefined ? null : (
            <Pulsable
              onPress={accion.alPulsar}
              accessibilityLabel={accion.nombre ?? accion.etiqueta}
              hitSlop={(AREA_TACTIL_MINIMA - tema.tipografia.escala.etiqueta.alturaLinea) / 2}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: tema.espaciado.xs }}>
                {accion.icono === undefined ? null : (
                  <Icono nombre={accion.icono} color={tema.colores.acento} tamano={16} />
                )}
                <Texto nivel="etiqueta" tono="acento">
                  {accion.etiqueta}
                </Texto>
              </View>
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
