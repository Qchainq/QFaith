// El nombre de la aplicación con su señal. Solo donde todavía no se ha entrado:
// dentro, la aplicación no necesita decir cómo se llama.
import { LinearGradient } from 'expo-linear-gradient';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

const LADO = 52;

export function Marca() {
  const { t } = useTranslation();
  const tema = useTema();
  const nombre = t('comun.marca');
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: tema.espaciado.md }}>
      <View
        // Adorno: el nombre está escrito al lado.
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <LinearGradient
          colors={tema.colores.degradadoPortada}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{
            width: LADO,
            height: LADO,
            borderRadius: tema.radios.md,
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: tema.colores.sombraTarjeta,
          }}
        >
          <Texto nivel="tituloSecundario" espiritual tono="sobrePortada">
            {nombre.charAt(0)}
          </Texto>
          <View
            style={{
              position: 'absolute',
              right: 9,
              top: 9,
              width: 6,
              height: 6,
              borderRadius: tema.radios.completo,
              backgroundColor: tema.colores.doradoPortada,
            }}
          />
        </LinearGradient>
      </View>
      <Texto nivel="tituloSecundario" espiritual>
        {nombre}
      </Texto>
    </View>
  );
}
