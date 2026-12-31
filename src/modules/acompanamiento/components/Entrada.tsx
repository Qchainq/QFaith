// Con qué ánimo se empieza un formulario: el título de verdad, que arriba no cabe, y una línea.
import { View } from 'react-native';

import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

/** Ya traducidos por quien llama. */
export function Entrada({ titulo, texto }: { readonly titulo: string; readonly texto: string }) {
  const { espaciado } = useTema();
  return (
    <View style={{ gap: espaciado.sm }}>
      <Texto nivel="tituloSecundario" serif accessibilityRole="header">
        {titulo}
      </Texto>
      <Texto tono="secundario">{texto}</Texto>
    </View>
  );
}
