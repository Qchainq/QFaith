// Texto del Design System. Aplica la escala tipográfica y respeta el ajuste
// de tamaño del sistema. Ningún componente usa `Text` de React Native
// directamente.
import { Text as TextoNativo, type TextProps, type TextStyle } from 'react-native';

import { useTema } from '@shared/theme/ProveedorTema';
import type { tipografia } from '@shared/theme/tokens';

export type NivelTexto = keyof typeof tipografia.escala;
type TonoTexto = 'principal' | 'secundario' | 'tenue' | 'acento' | 'error' | 'exito';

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

  return <TextoNativo {...resto} style={[estiloBase, style]} />;
}
