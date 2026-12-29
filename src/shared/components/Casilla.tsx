// Una cosa del día que se marca y se desmarca.
//
// Oliva al estar hecha, y con su señal: el color solo no lo diría. Sin hacer no
// lleva color ninguno, porque sin hacer no está mal (invariante 12).
import { View } from 'react-native';

import { Icono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Relleno } from '@shared/components/Relleno';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

export interface PropsCasilla {
  readonly etiqueta: string;
  readonly detalle?: string;
  readonly marcada: boolean;
  readonly alCambiar: () => void;
  /** Si además se puede abrir: se marca en el círculo y se abre en lo escrito. */
  readonly alAbrir?: () => void;
}

export const CIRCULO = 30;

/** Solo el dibujo: quien lo pone es quien dice qué se marca y se deja tocar. */
export function CirculoDeCasilla({
  marcado,
  lado = CIRCULO,
}: {
  readonly marcado: boolean;
  readonly lado?: number;
}) {
  const { colores, radios } = useTema();
  return (
    <View
      style={{
        width: lado,
        height: lado,
        borderRadius: radios.completo,
        ...(marcado
          ? { boxShadow: colores.botones.oliva.sombra }
          : { borderWidth: 1.75, borderColor: colores.exito }),
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {marcado ? (
        <>
          <Relleno color="oliva" />
          <Icono nombre="hecho" color={colores.botones.oliva.texto} tamano={lado * 0.48} />
        </>
      ) : null}
    </View>
  );
}

export function Casilla({ etiqueta, detalle, marcada, alCambiar, alAbrir }: PropsCasilla) {
  const tema = useTema();
  const comoCasilla = {
    onPress: alCambiar,
    accessibilityRole: 'checkbox',
    accessibilityLabel: etiqueta,
    accessibilityState: { checked: marcada },
  } as const;
  const fila = {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tema.espaciado.md,
    minHeight: AREA_TACTIL_MINIMA,
    paddingVertical: tema.espaciado.sm,
  } as const;

  const circulo = <CirculoDeCasilla marcado={marcada} lado={AREA_TACTIL_MINIMA} />;
  const escrito = (
    <View style={{ flex: 1 }}>
      <Texto nivel="boton">{etiqueta}</Texto>
      {detalle === undefined ? null : (
        <Texto nivel="nota" tono="secundario">
          {detalle}
        </Texto>
      )}
    </View>
  );

  if (alAbrir === undefined) {
    return (
      <Pulsable {...comoCasilla} estiloInterior={fila}>
        {circulo}
        {escrito}
      </Pulsable>
    );
  }
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: tema.espaciado.sm + tema.espaciado.xs,
      }}
    >
      <Pulsable
        {...comoCasilla}
        estiloInterior={{
          minHeight: AREA_TACTIL_MINIMA,
          minWidth: AREA_TACTIL_MINIMA,
          justifyContent: 'center',
        }}
      >
        {circulo}
      </Pulsable>
      <Pulsable
        onPress={alAbrir}
        accessibilityLabel={etiqueta}
        {...(detalle === undefined ? {} : { accessibilityHint: detalle })}
        estilo={{ flex: 1 }}
        estiloInterior={fila}
      >
        {escrito}
        <Icono nombre="seguir" color={tema.colores.textoTenue} tamano={20} />
      </Pulsable>
    </View>
  );
}
