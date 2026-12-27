// Lista del Design System: separación, márgenes y qué se ve cuando está vacía.
import { useRef } from 'react';
import { FlatList, View, type FlatListProps } from 'react-native';

import { useHuecos } from '@shared/components/huecos';
import { useTema } from '@shared/theme/ProveedorTema';
import type { espaciado } from '@shared/theme/tokens';

export interface PropsLista<T> extends Omit<
  FlatListProps<T>,
  'style' | 'contentContainerStyle' | 'ItemSeparatorComponent' | 'onContentSizeChange'
> {
  readonly separacion?: keyof typeof espaciado;
  /** Falso cuando debajo hay algo fijo, como el campo de una conversación. */
  readonly hastaAbajo?: boolean;
  /** En una conversación, lo último se ve sin tener que bajar a buscarlo. */
  readonly sigueLoUltimo?: boolean;
}

export function Lista<T>({
  separacion = 'md',
  hastaAbajo = true,
  sigueLoUltimo = false,
  ...resto
}: PropsLista<T>) {
  const lista = useRef<FlatList<T>>(null);
  const tema = useTema();
  const { lateral, reservado, accion } = useHuecos();
  const debajo = hastaAbajo ? reservado : 0;
  return (
    <FlatList
      ref={lista}
      onContentSizeChange={() => {
        if (sigueLoUltimo) lista.current?.scrollToEnd({ animated: false });
      }}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      {...resto}
      // Sube un poco para que quepa la sombra de lo primero: si no, se corta.
      style={{ marginTop: -tema.espaciado.md, marginHorizontal: -lateral, marginBottom: -debajo }}
      contentContainerStyle={{
        // Que lo vacío pueda ocupar la pantalla y quedar en su centro.
        flexGrow: 1,
        paddingHorizontal: lateral,
        paddingTop: tema.espaciado.md,
        paddingBottom: debajo + (hastaAbajo ? accion : 0) + tema.espaciado.md,
      }}
      ItemSeparatorComponent={() => <View style={{ height: tema.espaciado[separacion] }} />}
    />
  );
}
