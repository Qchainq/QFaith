// Una ficha: un toque para elegir, filtrar o ir a algo. Van varias juntas, en una
// línea que se desliza o partiéndose en las que hagan falta.
import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';

import { useHuecos } from '@shared/components/huecos';
import { Icono, type NombreIcono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

export interface PropsFicha {
  /** Ya traducida por quien llama. */
  readonly etiqueta: string;
  /** Cómo se lee en voz alta, si lo escrito no basta. */
  readonly nombre?: string;
  readonly icono?: NombreIcono;
  /** Se está usando. Con aspa, tocarla es dejar de hacerlo. */
  readonly elegida?: boolean;
  readonly conAspa?: boolean;
  readonly deshabilitada?: boolean;
  readonly alPulsar: () => void;
}

export function Ficha({
  etiqueta,
  nombre = etiqueta,
  icono,
  elegida = false,
  conAspa = false,
  deshabilitada = false,
  alPulsar,
}: PropsFicha) {
  const tema = useTema();
  const color = elegida ? tema.colores.acentoContraste : tema.colores.textoPrincipal;
  return (
    <Pulsable
      onPress={alPulsar}
      disabled={deshabilitada}
      accessibilityLabel={nombre}
      accessibilityState={{ selected: elegida, disabled: deshabilitada }}
      estiloInterior={{
        minHeight: AREA_TACTIL_MINIMA,
        flexDirection: 'row',
        alignItems: 'center',
        gap: tema.espaciado.xs + 2,
        paddingHorizontal: tema.espaciado.md,
        borderRadius: tema.radios.completo,
        borderWidth: 1,
        borderColor: elegida ? tema.colores.acento : tema.colores.separador,
        backgroundColor: elegida ? tema.colores.acento : tema.colores.cristal,
        opacity: deshabilitada ? 0.5 : 1,
      }}
      // Sin esto, una larga se sale por la derecha en vez de partirse.
      estilo={{ flexShrink: 1 }}
    >
      {icono === undefined ? null : (
        <Icono nombre={icono} color={elegida ? color : tema.colores.acento} tamano={16} />
      )}
      <Texto nivel="etiqueta" style={{ color, flexShrink: 1 }}>
        {etiqueta}
      </Texto>
      {conAspa ? <Icono nombre="cerrar" color={color} tamano={16} /> : null}
    </Pulsable>
  );
}

export interface PropsFichas {
  readonly children: ReactNode;
  /** Una sola línea que se desliza, para lo que va encima de una lista. */
  readonly enLinea?: boolean;
}

export function Fichas({ children, enLinea = false }: PropsFichas) {
  const tema = useTema();
  const { lateral } = useHuecos();
  return enLinea ? (
    // Hasta el borde de la pantalla: cortada por el margen, no parece que siga.
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      style={{ marginHorizontal: -lateral, flexGrow: 0 }}
      contentContainerStyle={{ gap: tema.espaciado.sm, paddingHorizontal: lateral }}
    >
      {children}
    </ScrollView>
  ) : (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: tema.espaciado.sm }}>
      {children}
    </View>
  );
}
