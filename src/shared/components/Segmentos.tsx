// Pasar de una forma de ver lo mismo a otra: todas a la vista y una puesta.
import { useWindowDimensions, View } from 'react-native';

import type { Opcion } from '@shared/components/Opciones';
import { Pulsable } from '@shared/components/Pulsable';
import { Relleno } from '@shared/components/Relleno';
import { Texto } from '@shared/components/Texto';
import { anchoEscrito } from '@shared/theme/anchoDeLetra';
import { medidaDe } from '@shared/theme/dimensiones';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA, tipografia, type NombreBoton } from '@shared/theme/tokens';

/** Comparten una línea: con la letra más grande del sistema no cabrían. */
const LETRA_MAXIMA = 1.3;

export interface PropsSegmentos<T> {
  /** De qué se elige, para el lector de pantalla. Ya traducido por quien llama. */
  readonly nombre: string;
  readonly opciones: readonly Opcion<T>[];
  readonly valor: T;
  readonly alElegir: (valor: T) => void;
  /** Sin decirlo, el de los botones de la pantalla. */
  readonly color?: NombreBoton;
  /** Lo que se elige se queda puesto, como un ajuste: no es otra forma de ver lo mismo. */
  readonly esAjuste?: boolean;
}

export function Segmentos<T extends string>({
  nombre,
  opciones,
  valor,
  alElegir,
  color,
  esAjuste = false,
}: PropsSegmentos<T>) {
  const { colores, boton, enLaCabecera, espaciado, radios } = useTema();
  const { width, height } = useWindowDimensions();
  // Crecen hasta donde caben todas enteras: «Fav…» no dice nada a nadie.
  const escritas = opciones.reduce((suma, { etiqueta }) => suma + anchoEscrito(etiqueta), 0);
  const libre = medidaDe(width, height).anchoDeContenido - espaciado.sm * (opciones.length * 2 + 1);
  const crece = Math.min(
    LETRA_MAXIMA,
    Math.max(1, libre / (escritas * tipografia.escala.etiqueta.tamano)),
  );
  return (
    <View
      accessibilityRole={esAjuste ? 'radiogroup' : 'tablist'}
      accessibilityLabel={nombre}
      style={{
        flexDirection: 'row',
        padding: espaciado.xs - 1,
        borderRadius: radios.completo,
        borderWidth: 1,
        borderColor: colores.pistaBorde,
        backgroundColor: colores.pista,
        boxShadow: colores.fichaSombra,
      }}
    >
      {opciones.map((opcion) => {
        const elegida = opcion.valor === valor;
        return (
          <Pulsable
            key={opcion.valor}
            onPress={() => alElegir(opcion.valor)}
            accessibilityRole={esAjuste ? 'radio' : 'tab'}
            accessibilityLabel={opcion.nombre ?? opcion.etiqueta}
            accessibilityState={esAjuste ? { checked: elegida } : { selected: elegida }}
            // Una palabra larga se lleva más sitio: a partes iguales se cortaría.
            estilo={{ flexGrow: 1, flexShrink: 1, flexBasis: 'auto' }}
            estiloInterior={{
              minHeight: AREA_TACTIL_MINIMA,
              paddingHorizontal: espaciado.sm,
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: radios.completo,
              ...(elegida
                ? { backgroundColor: colores.relleno, boxShadow: colores.fichaSombra }
                : {}),
            }}
          >
            {elegida && !enLaCabecera ? <Relleno color={color ?? boton} /> : null}
            <Texto
              nivel="etiqueta"
              tono="secundario"
              maxFontSizeMultiplier={crece}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.85}
              style={elegida ? { color: colores.sobreRelleno } : undefined}
            >
              {opcion.etiqueta}
            </Texto>
          </Pulsable>
        );
      })}
    </View>
  );
}
