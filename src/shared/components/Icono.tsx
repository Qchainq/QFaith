// Iconos del Design System: lineales y todos de la misma familia (Documento 3).
//
// Se piden por lo que significan, no por cómo se llaman en la biblioteca: así
// una pantalla no puede traer uno de otro estilo, y cambiar de biblioteca es
// cambiar esta tabla.
import Feather from '@expo/vector-icons/Feather';
import type { ColorValue } from 'react-native';

const DIBUJOS = {
  inicio: 'home',
  biblia: 'book-open',
  oracion: 'heart',
  ia: 'message-circle',
  perfil: 'user',
} as const;

export type NombreIcono = keyof typeof DIBUJOS;

export interface PropsIcono {
  readonly nombre: NombreIcono;
  readonly color: ColorValue;
  readonly tamano: number;
}

export function Icono({ nombre, color, tamano }: PropsIcono) {
  return (
    <Feather
      name={DIBUJOS[nombre]}
      color={color}
      size={tamano}
      // Siempre acompaña a un texto, que es lo que lee el lector de pantalla.
      accessibilityElementsHidden
      importantForAccessibility="no"
    />
  );
}
