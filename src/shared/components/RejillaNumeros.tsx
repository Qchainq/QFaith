// Elegir un número entre muchos: los capítulos de un libro, que pueden ser uno
// o ciento cincuenta. Se recicla al desplazarse, como cualquier lista.
import type { ReactNode } from 'react';
import { useWindowDimensions, View } from 'react-native';

import { Lista } from '@shared/components/Lista';
import type { Sitio } from '@shared/components/sitio';
import { Pulsable } from '@shared/components/Pulsable';
import { letraMaximaDe, Texto } from '@shared/components/Texto';
import { anchoEscrito } from '@shared/theme/anchoDeLetra';
import { medidaDe, type MedidaPantalla } from '@shared/theme/dimensiones';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA, espaciado, tipografia } from '@shared/theme/tokens';

const HUECO = 'sm';
/** El mismo con cualquier letra: el número más grande cabe, y se sabe dónde está cada uno. */
const ALTO = AREA_TACTIL_MINIMA + espaciado.xs;
const LADO_MINIMO = ALTO;
/** Con más sitio, casillas algo más anchas: con las mínimas saldrían filas de once. */
const LADO_CON_SITIO = LADO_MINIMO + espaciado.xs;

/** En un teléfono, de cinco en cinco: en uno algo más ancho cabrían seis, y se cuenta peor. */
const COLUMNAS_EN_TELEFONO = 5;

/** Lo que mide el número más ancho que puede salir, con aire a los lados. */
const anchoDelMayor = (hasta: number, escalaDeLetra: number): number =>
  anchoEscrito(String(hasta).replace(/\d/g, '8')) *
    tipografia.escala.boton.tamano *
    Math.min(letraMaximaDe('boton'), escalaDeLetra) +
  espaciado.sm;

/** Con la letra grande caben menos si los números lo piden: los de tres cifras, y no el 4. */
const columnasEn = (
  { anchoDeContenido, tamano }: Pick<MedidaPantalla, 'anchoDeContenido' | 'tamano'>,
  escalaDeLetra: number,
  hasta: number,
): number => {
  const enTelefono = tamano === 'compacto';
  const lado = Math.max(
    enTelefono ? LADO_MINIMO : LADO_CON_SITIO,
    anchoDelMayor(hasta, escalaDeLetra),
  );
  const caben = Math.floor((anchoDeContenido + espaciado[HUECO]) / (lado + espaciado[HUECO]));
  return Math.max(1, enTelefono ? Math.min(COLUMNAS_EN_TELEFONO, caben) : caben);
};

export interface PropsRejillaNumeros {
  /** Del uno a este. */
  readonly hasta: number;
  /** Lo que lee el lector de pantalla: «7» a secas no dice de qué. */
  readonly etiqueta: (numero: number) => string;
  /**
   * Los que ya están hechos, de otro color. Dilo también en su `etiqueta`, y escribe en la
   * pantalla qué quiere decir ese color: aquí no hay sitio para una señal en cada uno.
   */
  readonly hechos?: ReadonlySet<number>;
  /** En el que se está. Si al abrirla no se ve, ya está colocada en él. */
  readonly actual?: number | undefined;
  /** Lo que va encima de los primeros, y sube con ellos. */
  readonly alPrincipio?: ReactNode;
  /** Para volver a donde se estaba al cerrar el que se elija. */
  readonly sitio?: Sitio | undefined;
  readonly alElegir: (numero: number) => void;
}

export function RejillaNumeros({
  hasta,
  etiqueta,
  hechos,
  actual,
  alPrincipio,
  sitio,
  alElegir,
}: PropsRejillaNumeros) {
  const { colores, espaciado: huecos, radios } = useTema();
  const { width, height, fontScale } = useWindowDimensions();
  const columnas = columnasEn(medidaDe(width, height), fontScale, hasta);
  // Las casillas que faltan en la última fila, para que las demás no se estiren.
  const casillas = Array.from({ length: Math.ceil(hasta / columnas) * columnas }, (_, i) => i + 1);

  return (
    <Lista
      // Al girar el teléfono cambian las columnas, y la lista no sabe rehacerse.
      key={columnas}
      data={casillas}
      sitio={sitio}
      abrirPor={
        actual === undefined
          ? undefined
          : { linea: Math.floor((actual - 1) / columnas), alto: ALTO }
      }
      alPrincipio={alPrincipio}
      numColumns={columnas}
      {...(columnas === 1 ? {} : { columnWrapperStyle: { gap: huecos[HUECO] } })}
      separacion={HUECO}
      keyExtractor={String}
      renderItem={({ item: numero }) => {
        if (numero > hasta) return <View style={{ flex: 1 }} />;
        const esActual = numero === actual;
        const { fondo, color } = esActual
          ? colores.tintes.dorado
          : hechos?.has(numero) === true
            ? colores.tintes.acento
            : { fondo: colores.fondoElevado, color: colores.textoPrincipal };
        return (
          <Pulsable
            onPress={() => alElegir(numero)}
            accessibilityLabel={etiqueta(numero)}
            accessibilityState={{ selected: esActual }}
            estilo={{ flex: 1 }}
            estiloInterior={{
              height: ALTO,
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: radios.md,
              backgroundColor: fondo,
              boxShadow: colores.sombraCasilla,
            }}
          >
            <Texto nivel="boton" style={{ color }}>
              {numero}
            </Texto>
          </Pulsable>
        );
      }}
    />
  );
}
