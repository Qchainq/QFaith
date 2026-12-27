// Una nota que hay que ver sin que interrumpa (Documento 3: discretas, no
// invasivas). Lleva icono además de color, que por sí solo no dice nada.
import { useEffect, type ReactNode } from 'react';
import { AccessibilityInfo, Platform, View } from 'react-native';

import { Icono, type NombreIcono } from '@shared/components/Icono';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';
import type { NombreTinte } from '@shared/theme/tokens';

export interface PropsAviso {
  /** Ya traducido por quien llama. */
  readonly texto: string;
  readonly clase?: 'informacion' | 'hecho' | 'error';
  readonly icono?: NombreIcono;
  readonly children?: ReactNode;
}

const ASPECTO: Readonly<
  Record<'informacion' | 'hecho' | 'error', { tinte: NombreTinte; icono: NombreIcono }>
> = {
  informacion: { tinte: 'neutro', icono: 'aviso' },
  hecho: { tinte: 'oliva', icono: 'hecho' },
  error: { tinte: 'error', icono: 'aviso' },
};

export function Aviso({ texto, clase = 'informacion', icono, children }: PropsAviso) {
  const tema = useTema();
  const aspecto = ASPECTO[clase];
  // iOS no conoce las regiones vivas: sin decirlo, quien no ve la pantalla
  // creería que lo que pulsó salió bien.
  useEffect(() => {
    if (clase === 'error' && Platform.OS === 'ios') {
      AccessibilityInfo.announceForAccessibility(texto);
    }
  }, [clase, texto]);
  const { fondo, color } = tema.colores.tintes[aspecto.tinte];
  return (
    <View
      style={{
        flexDirection: 'row',
        gap: tema.espaciado.sm,
        padding: tema.espaciado.md,
        borderRadius: tema.radios.md,
        backgroundColor: fondo,
      }}
    >
      <View style={{ paddingTop: 1 }}>
        <Icono nombre={icono ?? aspecto.icono} color={color} tamano={18} />
      </View>
      <View style={{ flex: 1, gap: tema.espaciado.xs }}>
        <Texto nivel="nota" style={{ color }} accessibilityLiveRegion="polite">
          {texto}
        </Texto>
        {children}
      </View>
    </View>
  );
}
