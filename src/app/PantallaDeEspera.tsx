// Lo que se ve mientras se abre: lo mismo que enseña el teléfono al arrancar, en el mismo
// sitio, para que de una a otra no salte nada.
import { ActivityIndicator, Image, View, type ImageSourcePropType } from 'react-native';

import { Texto } from '@shared/components/Texto';
import { useMarco } from '@shared/state/estadoMarco';
import { useTema } from '@shared/theme/ProveedorTema';

/** Lo que mide en la pantalla del sistema: lo dice `app.config.ts`. */
const LADO = 288;
const CLARO = require('../../assets/icono/arranque.png') as ImageSourcePropType;
const OSCURO = require('../../assets/icono/arranque-oscuro.png') as ImageSourcePropType;

export function PantallaDeEspera({ mensaje }: { readonly mensaje: string }) {
  const { colores, esOscuro, espaciado } = useTema();
  const tinta = esOscuro ? 'light' : 'dark';
  useMarco({ arriba: tinta, abajo: tinta, sinPestanas: true });
  return (
    <View
      style={{
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: colores.fondo,
      }}
    >
      <Image
        source={esOscuro ? OSCURO : CLARO}
        // Adorno: lo que pasa lo dice el texto.
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{ width: LADO, height: LADO }}
      />
      {/* Fuera del centro, que es del dibujo. */}
      <View style={{ position: 'absolute', bottom: '18%', gap: espaciado.md }}>
        <ActivityIndicator color={colores.acento} accessibilityElementsHidden />
        <Texto nivel="nota" tono="secundario" accessibilityLiveRegion="polite">
          {mensaje}
        </Texto>
      </View>
    </View>
  );
}
