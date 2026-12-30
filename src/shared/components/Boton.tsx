// Botón del Design System. Cuatro variantes y ninguna más (Documento 3): primario,
// secundario, texto y cristal, que es el que va sobre un paisaje. Todas comparten
// altura, radio, tipografía y animación, así que un botón nuevo se resuelve eligiendo
// variante, nunca escribiendo estilos sueltos.
//
// El color lo pone el módulo: azul, oliva en hábitos y planes, arcilla en oración e
// iglesia. Solo se pide otro para lo que tiene el suyo, como «Respondida» en dorado.
import { useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  useWindowDimensions,
  View,
  type AccessibilityProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { Icono, type NombreIcono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Relleno } from '@shared/components/Relleno';
import { Texto } from '@shared/components/Texto';
import { letraQueCabe } from '@shared/theme/anchoDeLetra';
import { esLetraGrande } from '@shared/theme/dimensiones';
import { useTema } from '@shared/theme/ProveedorTema';
import {
  AREA_TACTIL_MINIMA,
  tipografia,
  type NombreBoton,
  type NombreTinte,
} from '@shared/theme/tokens';

export type VarianteBoton = 'primario' | 'secundario' | 'texto' | 'cristal';

/** Lo que ocupa un botón de una línea. La pantalla lo reserva bajo una lista. */
export const ALTO_BOTON = AREA_TACTIL_MINIMA + 8;

export interface PropsBoton extends Pick<
  AccessibilityProps,
  'accessibilityHint' | 'accessibilityLabel'
> {
  /** Ya traducido por quien llama: aquí nunca se escribe texto literal. */
  readonly etiqueta: string;
  readonly onPress: () => void;
  readonly variante?: VarianteBoton;
  /** Solo si no es el del módulo. */
  readonly color?: NombreBoton;
  readonly icono?: NombreIcono;
  /** En lugar del icono, la marca de otra empresa, que va con sus propios colores. */
  readonly marca?: ReactNode;
  /** Detrás del texto: hacia dónde lleva. */
  readonly iconoFinal?: NombreIcono;
  /** Quita o termina algo. Cambia el color, no la forma: sigue siendo el mismo. */
  readonly destructivo?: boolean;
  /** El de una cabecera o el de al lado de un título. */
  readonly compacto?: boolean;
  /**
   * Su sitio es fijo, como el de una barra: antes que partirse en dos renglones, encoge un
   * poco. Con la letra grande no, que sería quitársela a quien la pidió.
   */
  readonly enUnaLinea?: boolean;
  readonly deshabilitado?: boolean;
  readonly cargando?: boolean;
  readonly estilo?: StyleProp<ViewStyle>;
}

/** Lo más que encoge la letra para no partirse. Con menos, se parte. */
const LETRA_MINIMA = 12;

/** El fondo claro que va con cada color. El dorado y el rojo tienen el suyo. */
const TINTE_DEL_BOTON: Readonly<Record<NombreBoton, NombreTinte>> = {
  azul: 'azul',
  marino: 'marino',
  oliva: 'oliva',
  arcilla: 'arcilla',
  dorado: 'dorado',
  error: 'error',
};

export function Boton({
  etiqueta,
  onPress,
  variante = 'primario',
  color,
  icono,
  marca,
  iconoFinal,
  destructivo = false,
  compacto = false,
  enUnaLinea = false,
  deshabilitado = false,
  cargando = false,
  estilo,
  accessibilityHint,
  accessibilityLabel = etiqueta,
}: PropsBoton) {
  const { colores, boton, escena, espaciado, radios } = useTema();
  const { fontScale } = useWindowDimensions();
  const inactivo = deshabilitado || cargando;
  const nivel = compacto ? 'etiqueta' : 'boton';
  const ladoDelIcono = compacto ? 17 : 19;
  // Lo que hay dentro, para lo escrito y sus iconos. Se sabe al medirlo.
  const [dentro, setDentro] = useState<number | null>(null);
  const conIconos = [icono, iconoFinal].filter((uno) => uno !== undefined).length;
  const letra =
    dentro === null
      ? tipografia.escala[nivel].tamano
      : Math.min(
          tipografia.escala[nivel].tamano,
          letraQueCabe(etiqueta, dentro - conIconos * (ladoDelIcono + espaciado.sm)) /
            Math.max(1, fontScale),
        );
  const enUna = enUnaLinea && !esLetraGrande(fontScale) && letra >= LETRA_MINIMA;
  const elColor = destructivo ? 'error' : (color ?? boton);
  const tinte = colores.tintes[TINTE_DEL_BOTON[elColor]];

  const colorTexto = {
    primario: colores.botones[elColor].texto,
    secundario: tinte.color,
    texto: destructivo ? colores.error : color === undefined ? colores.acento : tinte.color,
    cristal: escena.sobre,
  }[variante];

  const caja: Readonly<Record<VarianteBoton, ViewStyle | null>> = {
    primario: inactivo ? null : { boxShadow: colores.botones[elColor].sombra },
    secundario: { backgroundColor: tinte.fondo },
    texto: null,
    cristal: {
      backgroundColor: escena.cristal,
      borderWidth: 1,
      borderColor: escena.cristalBorde,
    },
  };

  return (
    <Pulsable
      onPress={onPress}
      disabled={inactivo}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: inactivo, busy: cargando }}
      {...(accessibilityHint === undefined ? {} : { accessibilityHint })}
      estilo={estilo}
      estiloInterior={[
        styles.base,
        {
          minHeight: compacto ? AREA_TACTIL_MINIMA : ALTO_BOTON,
          borderRadius: radios.completo,
          paddingHorizontal:
            variante === 'texto' && compacto
              ? 0
              : compacto || enUnaLinea
                ? espaciado.md
                : espaciado.lg,
          paddingVertical: espaciado.sm,
          // El estado deshabilitado no depende solo del color: además del
          // tono, el lector de pantalla lo anuncia.
          opacity: inactivo ? 0.5 : 1,
        },
        caja[variante],
      ]}
    >
      {variante === 'primario' ? <Relleno color={elColor} /> : null}
      <View
        style={[styles.contenido, { gap: espaciado.sm }]}
        {...(enUnaLinea
          ? { onLayout: ({ nativeEvent }) => setDentro(nativeEvent.layout.width) }
          : {})}
      >
        {cargando ? (
          <ActivityIndicator color={colorTexto} accessibilityElementsHidden />
        ) : (
          <>
            {marca}
            {icono === undefined ? null : (
              <Icono nombre={icono} color={colorTexto} tamano={ladoDelIcono} />
            )}
            {/* Centrado también cuando ocupa dos líneas: en otro idioma, o con
                la letra grande, le pasa a cualquiera. */}
            <Texto
              nivel={nivel}
              style={[styles.texto, { color: colorTexto }, enUna ? { fontSize: letra } : null]}
              {...(enUna
                ? { numberOfLines: 1, adjustsFontSizeToFit: true, minimumFontScale: 0.8 }
                : {})}
            >
              {etiqueta}
            </Texto>
            {iconoFinal === undefined ? null : (
              <Icono nombre={iconoFinal} color={colorTexto} tamano={ladoDelIcono} />
            )}
          </>
        )}
      </View>
    </Pulsable>
  );
}

const styles = StyleSheet.create({
  base: { justifyContent: 'center' },
  contenido: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  texto: { textAlign: 'center', flexShrink: 1 },
});
