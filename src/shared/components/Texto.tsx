// Texto del Design System. Aplica la escala tipográfica y respeta el ajuste
// de tamaño del sistema. Ningún componente usa `Text` de React Native
// directamente.
import { Text as TextoNativo, type TextProps, type TextStyle } from 'react-native';

import { useTema } from '@shared/theme/ProveedorTema';
import type { tipografia } from '@shared/theme/tokens';

export type NivelTexto = keyof typeof tipografia.escala;
type TonoTexto = 'principal' | 'secundario' | 'tenue' | 'acento' | 'error' | 'exito';

/**
 * Lo más que crece cada uno con el ajuste del teléfono. Lo que se lee, hasta el doble. Un
 * titular ya es grande: más allá, sus palabras no caben enteras en un renglón.
 */
const LETRA_MAXIMA: Readonly<Partial<Record<NivelTexto, number>>> = {
  portada: 1.3,
  tituloPrincipal: 1.4,
  tituloSecundario: 1.6,
};
const EL_DOBLE = 2;
export const letraMaximaDe = (nivel: NivelTexto): number => LETRA_MAXIMA[nivel] ?? EL_DOBLE;

export interface PropsTexto extends TextProps {
  readonly nivel?: NivelTexto;
  readonly tono?: TonoTexto;
  /** Source Serif 4: titulares, y lo que se lee despacio. */
  readonly serif?: boolean;
}

export function Texto({
  nivel = 'texto',
  tono = 'principal',
  serif = false,
  style,
  ...resto
}: PropsTexto) {
  const { colores, tipografia } = useTema();
  const escala = tipografia.escala[nivel];

  const colorPorTono: Record<TonoTexto, string> = {
    principal: colores.textoPrincipal,
    secundario: colores.textoSecundario,
    tenue: colores.textoTenue,
    acento: colores.acento,
    error: colores.error,
    exito: colores.exito,
  };

  const estiloBase: TextStyle = {
    fontSize: escala.tamano,
    lineHeight: escala.alturaLinea,
    fontWeight: escala.peso,
    color: colorPorTono[tono],
    fontFamily: serif ? tipografia.familias.titular : tipografia.familias.texto,
    ...(serif && nivel in tipografia.entreLetras
      ? { letterSpacing: tipografia.entreLetras[nivel as keyof typeof tipografia.entreLetras] }
      : {}),
  };

  return (
    <TextoNativo
      maxFontSizeMultiplier={letraMaximaDe(nivel)}
      {...resto}
      style={[estiloBase, style]}
    />
  );
}
