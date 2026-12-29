// El sitio de algo que todavía no está. Se ve que ahí irá, y no pide nada.
import { View } from 'react-native';

import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

/** `texto`, ya traducido por quien llama. */
export function CajaPunteada({ texto }: { readonly texto: string }) {
  const { colores, espaciado, radios } = useTema();
  return (
    <View
      style={{
        paddingHorizontal: espaciado.md,
        paddingVertical: espaciado.md,
        borderRadius: radios.lg,
        borderWidth: 1,
        borderStyle: 'dashed',
        borderColor: colores.textoTenue,
      }}
    >
      <Texto nivel="nota" tono="secundario">
        {texto}
      </Texto>
    </View>
  );
}
