// Elegir un número entre muchos: los capítulos de un libro, que pueden ser uno
// o ciento cincuenta. Se recicla al desplazarse, como cualquier lista.
import { useWindowDimensions, View } from 'react-native';

import { Icono } from '@shared/components/Icono';
import { Lista } from '@shared/components/Lista';
import type { Sitio } from '@shared/components/sitio';
import { Pulsable } from '@shared/components/Pulsable';
import { Relleno } from '@shared/components/Relleno';
import { Texto } from '@shared/components/Texto';
import { medidaDe } from '@shared/theme/dimensiones';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA, espaciado } from '@shared/theme/tokens';

const HUECO = 'sm';
const LADO_MINIMO = AREA_TACTIL_MINIMA + espaciado.sm;

/** Con la letra grande caben menos: tres cifras no pueden salirse de su casilla. */
const columnasEn = (ancho: number, escalaDeLetra: number): number =>
  Math.max(
    1,
    Math.floor(
      (ancho + espaciado[HUECO]) / (LADO_MINIMO * Math.max(1, escalaDeLetra) + espaciado[HUECO]),
    ),
  );

export interface PropsRejillaNumeros {
  /** Del uno a este. */
  readonly hasta: number;
  /** Lo que lee el lector de pantalla: «7» a secas no dice de qué. */
  readonly etiqueta: (numero: number) => string;
  /** Los que ya están hechos: otro color y una señal. Dilo también en su `etiqueta`. */
  readonly hechos?: ReadonlySet<number>;
  /** En el que se está. */
  readonly actual?: number | undefined;
  /** Para volver a donde se estaba al cerrar el que se elija. */
  readonly sitio?: Sitio | undefined;
  readonly alElegir: (numero: number) => void;
}

export function RejillaNumeros({
  hasta,
  etiqueta,
  hechos,
  actual,
  sitio,
  alElegir,
}: PropsRejillaNumeros) {
  const tema = useTema();
  const { width, height, fontScale } = useWindowDimensions();
  const columnas = columnasEn(medidaDe(width, height).anchoDeContenido, fontScale);
  // Las casillas que faltan en la última fila, para que las demás no se estiren.
  const casillas = Array.from({ length: Math.ceil(hasta / columnas) * columnas }, (_, i) => i + 1);

  return (
    <Lista
      // Al girar el teléfono cambian las columnas, y la lista no sabe rehacerse.
      key={columnas}
      data={casillas}
      sitio={sitio}
      numColumns={columnas}
      {...(columnas === 1 ? {} : { columnWrapperStyle: { gap: tema.espaciado[HUECO] } })}
      separacion={HUECO}
      keyExtractor={String}
      renderItem={({ item: numero }) => {
        if (numero > hasta) return <View style={{ flex: 1 }} />;
        const esActual = numero === actual;
        const hecho = hechos?.has(numero) === true;
        const color = esActual
          ? tema.colores.botones[tema.boton].texto
          : hecho
            ? tema.colores.tintes.acento.color
            : tema.colores.textoPrincipal;
        return (
          <Pulsable
            onPress={() => alElegir(numero)}
            accessibilityLabel={etiqueta(numero)}
            accessibilityState={{ selected: esActual }}
            estilo={{ flex: 1 }}
            estiloInterior={{
              minHeight: AREA_TACTIL_MINIMA,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 2,
              borderRadius: tema.radios.completo,
              backgroundColor: hecho ? tema.colores.tintes.acento.fondo : tema.colores.fondoElevado,
              boxShadow: tema.colores.fichaSombra,
            }}
          >
            {esActual ? <Relleno color={tema.boton} /> : null}
            <Texto nivel="etiqueta" style={{ color }}>
              {numero}
            </Texto>
            {hecho ? <Icono nombre="hecho" color={color} tamano={11} /> : null}
          </Pulsable>
        );
      }}
    />
  );
}
