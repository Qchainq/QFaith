// La inicial de la persona, a falta de una foto que no se le ha pedido.
import { LinearGradient } from 'expo-linear-gradient';

import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

const LADO = 60;

export function Monograma({ nombre }: { readonly nombre: string }) {
  const tema = useTema();
  // Por punto de código: cortar por posición partiría en dos algunas letras.
  const inicial = [...nombre.trim()][0]?.toLocaleUpperCase() ?? '';
  return (
    <LinearGradient
      colors={tema.colores.degradadoPortada}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      // Adorno: el nombre entero está al lado.
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: LADO,
        height: LADO,
        borderRadius: tema.radios.completo,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Texto nivel="tituloSecundario" espiritual tono="sobrePortada">
        {inicial}
      </Texto>
    </LinearGradient>
  );
}
