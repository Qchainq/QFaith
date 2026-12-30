// Lo de dentro de algo que flota. Si no cabe, con la letra grande o en un teléfono bajo, se
// desplaza y se puede llegar a todo. Cuando cabe, no se nota que está.
//
// Lo que tiene que verse siempre, como el título y el botón de cerrar, se queda fuera.
import type { ReactNode } from 'react';
import { ScrollView } from 'react-native';

export interface PropsSiNoCabe {
  readonly children: ReactNode;
  readonly separacion?: number;
  /**
   * Lo que lo separa de lo de arriba y del borde de lo que flota. Lo que se desplaza llega
   * hasta ahí: cortado antes, se cortarían también las sombras de lo que lleva dentro.
   */
  readonly arriba: number;
  readonly lados: number;
  readonly abajo: number;
  /** El de las esquinas de abajo de lo que flota. */
  readonly radio: number;
}

/** Va el último, y lo que flota tiene que poder encogerse: `flexShrink` o `maxHeight`. */
export function SiNoCabe({ children, separacion = 0, arriba, lados, abajo, radio }: PropsSiNoCabe) {
  return (
    <ScrollView
      // Si cabe todo, no rebota: parecería que hay algo más.
      alwaysBounceVertical={false}
      keyboardShouldPersistTaps="handled"
      style={{
        flexGrow: 0,
        marginTop: -arriba,
        marginHorizontal: -lados,
        marginBottom: -abajo,
        borderBottomLeftRadius: radio,
        borderBottomRightRadius: radio,
      }}
      contentContainerStyle={{
        gap: separacion,
        paddingTop: arriba,
        paddingHorizontal: lados,
        paddingBottom: abajo,
      }}
    >
      {children}
    </ScrollView>
  );
}
