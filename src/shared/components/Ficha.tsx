// Una ficha: un toque para elegir, filtrar o ir a algo. Van varias juntas, en una
// línea que se desliza o partiéndose en las que hagan falta.
import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';

import { useHuecos } from '@shared/components/huecos';
import { Icono, type NombreIcono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Relleno } from '@shared/components/Relleno';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA, type NombreTinte } from '@shared/theme/tokens';

export interface PropsFicha {
  /** Ya traducida por quien llama. */
  readonly etiqueta: string;
  /** Cómo se lee en voz alta, si lo escrito no basta. */
  readonly nombre?: string;
  readonly icono?: NombreIcono;
  /** Se está usando. */
  readonly elegida?: boolean;
  /** Algo puesto, como una etiqueta o una persona: tocarla lo quita. */
  readonly conAspa?: boolean;
  /** Abre algo debajo. */
  readonly despliega?: boolean;
  /** Hace algo, en vez de elegir lo que se ve. */
  readonly accion?: boolean;
  /** Va siempre de este color, elegida o no. */
  readonly tinte?: NombreTinte;
  /** Al final de las puestas, para poner otra: solo lo escrito, sin su píldora. */
  readonly suelta?: boolean;
  readonly deshabilitada?: boolean;
  readonly alPulsar: () => void;
}

export function Ficha({
  etiqueta,
  nombre = etiqueta,
  icono,
  elegida = false,
  conAspa = false,
  despliega = false,
  tinte = conAspa ? 'acento' : undefined,
  accion = false,
  suelta = false,
  deshabilitada = false,
  alPulsar,
}: PropsFicha) {
  const { colores, boton, enLaCabecera, espaciado, radios } = useTema();
  const pareja = tinte === undefined ? undefined : colores.tintes[tinte];
  const color =
    pareja !== undefined
      ? pareja.color
      : elegida
        ? colores.sobreRelleno
        : suelta || accion
          ? colores.acento
          : colores.textoPrincipal;
  return (
    <Pulsable
      onPress={alPulsar}
      disabled={deshabilitada}
      accessibilityLabel={nombre}
      accessibilityState={{
        ...(accion ? {} : { selected: elegida }),
        disabled: deshabilitada,
      }}
      estiloInterior={{
        minHeight: AREA_TACTIL_MINIMA,
        flexDirection: 'row',
        alignItems: 'center',
        gap: espaciado.xs + 2,
        paddingHorizontal: suelta ? espaciado.sm : espaciado.md - 1,
        // Una de dos renglones no toca el borde.
        paddingVertical: espaciado.xs,
        borderRadius: radios.completo,
        ...(suelta
          ? {}
          : {
              borderWidth: 1,
              borderColor: pareja?.fondo ?? (elegida ? colores.relleno : colores.fichaBorde),
              backgroundColor: pareja?.fondo ?? (elegida ? colores.relleno : colores.ficha),
              boxShadow: colores.fichaSombra,
            }),
        opacity: deshabilitada ? 0.5 : 1,
      }}
      // Sin esto, una larga se sale por la derecha en vez de partirse.
      estilo={{ flexShrink: 1 }}
    >
      {elegida && pareja === undefined && !enLaCabecera ? <Relleno color={boton} /> : null}
      {icono === undefined ? null : (
        <Icono
          nombre={icono}
          color={elegida || pareja !== undefined ? color : colores.acento}
          tamano={16}
        />
      )}
      <Texto nivel="etiqueta" style={{ color, flexShrink: 1 }}>
        {etiqueta}
      </Texto>
      {conAspa || despliega ? (
        <Icono nombre={conAspa ? 'cerrar' : 'desplegar'} color={color} tamano={16} />
      ) : null}
    </Pulsable>
  );
}

export interface PropsFichas {
  readonly children: ReactNode;
  /** Una sola línea que se desliza, para lo que va encima de una lista. */
  readonly enLinea?: boolean;
}

export function Fichas({ children, enLinea = false }: PropsFichas) {
  const { espaciado } = useTema();
  const { lateral } = useHuecos();
  return enLinea ? (
    // Hasta el borde de la pantalla: cortada por el margen, no parece que siga.
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      // La sombra de las fichas no se corta por abajo.
      style={{ marginHorizontal: -lateral, marginVertical: -espaciado.sm, flexGrow: 0 }}
      contentContainerStyle={{
        gap: espaciado.sm,
        paddingHorizontal: lateral,
        paddingVertical: espaciado.sm,
      }}
    >
      {children}
    </ScrollView>
  ) : (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: espaciado.sm }}>{children}</View>
  );
}
