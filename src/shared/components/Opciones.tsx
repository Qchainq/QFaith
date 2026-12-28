// Elegir una entre pocas, con todas a la vista.
//
// Antes esto era un botón que iba rotando: para llegar a la octava había que
// pulsar ocho veces, y sin saber cuáles eran las otras siete.
import { ScrollView, View } from 'react-native';

import { useHuecos } from '@shared/components/huecos';
import { Pulsable } from '@shared/components/Pulsable';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

export interface Opcion<T> {
  readonly valor: T;
  /** Ya traducida por quien llama. */
  readonly etiqueta: string;
}

export interface PropsOpciones<T> {
  /**
   * De qué se elige. Se ve encima y va delante del nombre de cada una: con el
   * lector de pantalla, «General» a secas no dice de qué.
   */
  readonly titulo?: string;
  /** Qué significa elegir, debajo del título. */
  readonly nota?: string;
  readonly opciones: readonly Opcion<T>[];
  readonly valor: T;
  readonly alElegir: (valor: T) => void;
  /** Una sola línea que se desliza, para filtros encima de una lista. */
  readonly enLinea?: boolean;
  readonly deshabilitado?: boolean;
}

export function Opciones<T extends string | number | null>({
  titulo,
  nota,
  opciones,
  valor,
  alElegir,
  enLinea = false,
  deshabilitado = false,
}: PropsOpciones<T>) {
  const tema = useTema();
  const { lateral } = useHuecos();

  const fichas = opciones.map((opcion) => {
    const elegida = opcion.valor === valor;
    return (
      <Pulsable
        key={String(opcion.valor)}
        onPress={() => alElegir(opcion.valor)}
        disabled={deshabilitado}
        accessibilityLabel={
          titulo === undefined ? opcion.etiqueta : `${titulo}: ${opcion.etiqueta}`
        }
        accessibilityState={{ selected: elegida, disabled: deshabilitado }}
        estiloInterior={{
          minHeight: AREA_TACTIL_MINIMA,
          justifyContent: 'center',
          paddingHorizontal: tema.espaciado.md,
          borderRadius: tema.radios.completo,
          borderWidth: 1,
          borderColor: elegida ? tema.colores.acento : tema.colores.separador,
          backgroundColor: elegida ? tema.colores.acento : tema.colores.cristal,
          opacity: deshabilitado ? 0.5 : 1,
        }}
        // Sin esto, una larga se sale por la derecha en vez de partirse.
        estilo={enLinea ? undefined : { flexShrink: 1 }}
      >
        <Texto
          nivel="etiqueta"
          style={elegida ? { color: tema.colores.acentoContraste } : undefined}
        >
          {opcion.etiqueta}
        </Texto>
      </Pulsable>
    );
  });

  return (
    <View style={{ gap: tema.espaciado.sm }}>
      {titulo === undefined ? null : (
        <Texto nivel="etiqueta" tono="secundario">
          {titulo}
        </Texto>
      )}
      {nota === undefined ? null : (
        <Texto nivel="nota" tono="tenue">
          {nota}
        </Texto>
      )}
      {enLinea ? (
        // Hasta el borde de la pantalla: cortada por el margen, no parece que siga.
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          style={{ marginHorizontal: -lateral, flexGrow: 0 }}
          contentContainerStyle={{ gap: tema.espaciado.sm, paddingHorizontal: lateral }}
        >
          {fichas}
        </ScrollView>
      ) : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: tema.espaciado.sm }}>
          {fichas}
        </View>
      )}
    </View>
  );
}
