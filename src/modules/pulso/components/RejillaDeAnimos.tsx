// Las nueve respuestas, de tres en tres. Todas del mismo tamaño y ninguna antes que otra:
// ninguna es mejor ni peor.
import { LinearGradient } from 'expo-linear-gradient';
import { useTranslation } from 'react-i18next';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { Pulsable } from '@shared/components/Pulsable';
import { Relleno } from '@shared/components/Relleno';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

import { ESTADOS_PULSO, type EstadoPulso } from '../models/pulso';
import { TONO_DE } from './aspecto';
import { DibujoDelAnimo } from './DibujoDelAnimo';

/** El aro de la elegida, y lo que se separa de ella. */
const ARO = 2.5;
const HUECO = 3;
/** Con la letra más grande, tres nombres no caben en una línea. */
const LETRA_NORMAL = 1.25;

export interface PropsRejillaDeAnimos {
  readonly elegido: EstadoPulso | null;
  readonly alElegir: (estado: EstadoPulso) => void;
}

export function RejillaDeAnimos({ elegido, alElegir }: PropsRejillaDeAnimos) {
  const { fontScale } = useWindowDimensions();
  const porLinea = fontScale <= LETRA_NORMAL ? 3 : 2;
  return (
    <View
      accessibilityRole="radiogroup"
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        // El aro va por fuera: sin esto, las tarjetas no llegarían al margen.
        marginHorizontal: -(ARO + HUECO),
      }}
    >
      {ESTADOS_PULSO.map((estado) => (
        <Animo
          key={estado}
          estado={estado}
          puesto={estado === elegido}
          ancho={`${100 / porLinea}%`}
          alElegir={() => alElegir(estado)}
        />
      ))}
    </View>
  );
}

function Animo({
  estado,
  puesto,
  ancho,
  alElegir,
}: {
  readonly estado: EstadoPulso;
  readonly puesto: boolean;
  readonly ancho: `${number}%`;
  readonly alElegir: () => void;
}) {
  const { t } = useTranslation();
  const { colores, escena, esOscuro, espaciado, radios } = useTema();
  const tono = TONO_DE[estado];
  const { fondo, color } = colores.tintes[tono];
  const boton = colores.botones[tono];
  return (
    <Pulsable
      onPress={alElegir}
      accessibilityRole="radio"
      accessibilityLabel={t(`pulso.estados.${estado}`)}
      accessibilityState={{ checked: puesto }}
      estilo={{ width: ancho }}
      estiloInterior={{
        padding: HUECO,
        borderWidth: ARO,
        borderRadius: radios.lg + ARO + HUECO,
        borderColor: puesto ? colores.acento : 'transparent',
      }}
    >
      <View
        style={{
          minHeight: 106,
          alignItems: 'center',
          justifyContent: 'center',
          gap: 10,
          paddingHorizontal: espaciado.xs,
          paddingVertical: espaciado.sm + espaciado.xs,
          borderRadius: radios.lg,
          backgroundColor: fondo,
          boxShadow: colores.fichaSombra,
        }}
      >
        {puesto ? (
          <Relleno color={tono} radio={radios.lg} />
        ) : (
          <LinearGradient
            colors={[`rgba(255, 255, 255, ${esOscuro ? 0.06 : 0.5})`, 'rgba(255, 255, 255, 0)']}
            style={[StyleSheet.absoluteFill, styles.brillo, { borderRadius: radios.lg }]}
          />
        )}
        {/* En su caja: sin ella, en la web el degradado queda por delante. */}
        <View>
          <DibujoDelAnimo
            estado={estado}
            color={puesto ? escena.sobre : color}
            luz={puesto ? escena.sol : colores.espiritual}
          />
        </View>
        <Texto
          nivel="etiqueta"
          style={{ textAlign: 'center', color: puesto ? boton.texto : color }}
        >
          {t(`pulso.estados.${estado}`)}
        </Texto>
      </View>
    </Pulsable>
  );
}

const styles = StyleSheet.create({ brillo: { pointerEvents: 'none' } });
