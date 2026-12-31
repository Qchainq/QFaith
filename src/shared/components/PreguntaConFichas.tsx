// Una pregunta corta que se contesta de un toque, para el pie de una tarjeta: qué se pregunta, una
// línea si hace falta, y las respuestas en fichas.
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Fichas } from '@shared/components/Ficha';
import { Icono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

export interface PropsPreguntaConFichas {
  /** Ya traducidos por quien llama. */
  readonly titulo: string;
  readonly detalle: string;
  /** Si se puede no contestar: un aspa al lado, y cómo se lee. */
  readonly dejarla?: { readonly nombre: string; readonly alPulsar: () => void };
  /** Una `Ficha` por respuesta. */
  readonly children: ReactNode;
}

const ASPA = 18;

export function PreguntaConFichas({ titulo, detalle, dejarla, children }: PropsPreguntaConFichas) {
  const { colores, espaciado } = useTema();
  return (
    <View style={{ gap: espaciado.sm + 2 }}>
      <View style={{ flexDirection: 'row', gap: espaciado.sm }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Texto nivel="boton" accessibilityRole="header">
            {titulo}
          </Texto>
          <Texto nivel="nota" tono="secundario">
            {detalle}
          </Texto>
        </View>
        {dejarla === undefined ? null : (
          <Pulsable
            onPress={dejarla.alPulsar}
            accessibilityLabel={dejarla.nombre}
            // Es el aspa, y no su caja, lo que se alinea con lo escrito.
            estilo={{
              margin: -(AREA_TACTIL_MINIMA - ASPA) / 2,
              marginTop: -(AREA_TACTIL_MINIMA - ASPA) / 2 + 3,
            }}
            estiloInterior={{
              width: AREA_TACTIL_MINIMA,
              height: AREA_TACTIL_MINIMA,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Icono nombre="cerrar" color={colores.textoTenue} tamano={ASPA} />
          </Pulsable>
        )}
      </View>
      <Fichas>{children}</Fichas>
    </View>
  );
}
