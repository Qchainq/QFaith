// Pasar de una forma de ver lo mismo a otra: todas a la vista y una puesta.
import { View } from 'react-native';

import type { Opcion } from '@shared/components/Opciones';
import { Pulsable } from '@shared/components/Pulsable';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

/** Comparten una línea: con la letra más grande del sistema no cabrían. */
const LETRA_MAXIMA = 1.3;

export interface PropsSegmentos<T> {
  /** De qué se elige, para el lector de pantalla. Ya traducido por quien llama. */
  readonly nombre: string;
  readonly opciones: readonly Opcion<T>[];
  readonly valor: T;
  readonly alElegir: (valor: T) => void;
}

export function Segmentos<T extends string>({
  nombre,
  opciones,
  valor,
  alElegir,
}: PropsSegmentos<T>) {
  const tema = useTema();
  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={nombre}
      style={{
        flexDirection: 'row',
        padding: tema.espaciado.xs - 1,
        borderRadius: tema.radios.completo,
        backgroundColor: tema.colores.separador,
      }}
    >
      {opciones.map((opcion) => {
        const elegida = opcion.valor === valor;
        return (
          <Pulsable
            key={opcion.valor}
            onPress={() => alElegir(opcion.valor)}
            accessibilityRole="tab"
            accessibilityLabel={opcion.etiqueta}
            accessibilityState={{ selected: elegida }}
            estilo={{ flex: 1 }}
            estiloInterior={{
              minHeight: AREA_TACTIL_MINIMA,
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: tema.radios.completo,
              ...(elegida
                ? {
                    backgroundColor: tema.colores.fondoElevado,
                    boxShadow: tema.colores.sombraTarjeta,
                  }
                : {}),
            }}
          >
            <Texto
              nivel="etiqueta"
              tono={elegida ? 'acento' : 'secundario'}
              maxFontSizeMultiplier={LETRA_MAXIMA}
              numberOfLines={1}
            >
              {opcion.etiqueta}
            </Texto>
          </Pulsable>
        );
      })}
    </View>
  );
}
