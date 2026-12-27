// El cuerpo de una pantalla que no cabe entero. Su contenido
// pasa por detrás de la barra de pestañas, y aun así se puede leer hasta el final.
import type { ReactNode } from 'react';
import { ScrollView } from 'react-native';

import { useHuecos } from '@shared/components/huecos';
import { useTema } from '@shared/theme/ProveedorTema';
import type { espaciado } from '@shared/theme/tokens';

export interface PropsDesplazable {
  readonly children: ReactNode;
  readonly separacion?: keyof typeof espaciado;
}

export function Desplazable({ children, separacion = 'md' }: PropsDesplazable) {
  const tema = useTema();
  const { lateral, reservado, accion } = useHuecos();
  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      // Sube un poco para que quepa la sombra de lo primero: si no, se corta.
      style={{
        marginTop: -tema.espaciado.md,
        marginHorizontal: -lateral,
        marginBottom: -reservado,
      }}
      contentContainerStyle={{
        gap: tema.espaciado[separacion],
        paddingHorizontal: lateral,
        paddingTop: tema.espaciado.md,
        paddingBottom: reservado + accion + tema.espaciado.md,
      }}
    >
      {children}
    </ScrollView>
  );
}
