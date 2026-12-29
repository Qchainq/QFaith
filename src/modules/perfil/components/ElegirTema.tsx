import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { CALLADO } from '@shared/components/dibujos/adornos';
import { Pulsable } from '@shared/components/Pulsable';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

import { TEMAS, type Tema } from '../models/perfil';
import { MINIATURA, MiniaturaDeTema } from './MiniaturaDeTema';

export interface PropsElegirTema {
  readonly valor: Tema;
  readonly alElegir: (tema: Tema) => void;
}

/** Lo que se separa de la miniatura el aro del que está puesto, y lo que mide de grueso. */
const HUECO = 3;
const ARO = 2.5;

export function ElegirTema({ valor, alElegir }: PropsElegirTema) {
  const { t } = useTranslation();
  const { colores, espaciado } = useTema();
  return (
    <Superficie separacion="md" relleno="md">
      <Texto nivel="boton">{t('perfil.tema.titulo')}</Texto>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={t('perfil.tema.titulo')}
        style={{ flexDirection: 'row' }}
      >
        {TEMAS.map((tema) => {
          const elegido = tema === valor;
          return (
            <Pulsable
              key={tema}
              onPress={() => alElegir(tema)}
              accessibilityRole="radio"
              accessibilityLabel={t(`perfil.tema.${tema}`)}
              accessibilityState={{ checked: elegido }}
              estilo={{ flex: 1 }}
              estiloInterior={{ alignItems: 'center', gap: espaciado.sm }}
            >
              <View
                {...CALLADO}
                style={{
                  padding: HUECO,
                  borderWidth: ARO,
                  borderRadius: MINIATURA.radio + HUECO + ARO,
                  borderColor: elegido ? colores.acento : 'transparent',
                }}
              >
                <View style={{ borderRadius: MINIATURA.radio, boxShadow: colores.sombraTarjeta }}>
                  <MiniaturaDeTema tema={tema} />
                </View>
              </View>
              <Texto
                nivel="etiqueta"
                tono={elegido ? 'acento' : 'principal'}
                style={{ textAlign: 'center' }}
              >
                {t(`perfil.tema.${tema}`)}
              </Texto>
            </Pulsable>
          );
        })}
      </View>
    </Superficie>
  );
}
