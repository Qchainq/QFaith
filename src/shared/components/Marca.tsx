// El nombre de la aplicación con su señal. Solo donde todavía no se ha entrado:
// dentro, la aplicación no necesita decir cómo se llama.
import { useTranslation } from 'react-i18next';
import { Image, View, type ImageSourcePropType } from 'react-native';

import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

const LADO = 52;
// El mismo dibujo que el icono de la aplicación.
const SENAL = require('../../../assets/icono/marca.png') as ImageSourcePropType;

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
        style={{ borderRadius: tema.radios.md, boxShadow: tema.colores.sombraTarjeta }}
      >
        <Image source={SENAL} style={{ width: LADO, height: LADO, borderRadius: tema.radios.md }} />
      </View>
      <Texto nivel="tituloSecundario" espiritual>
        {nombre}
      </Texto>
    </View>
  );
}
