// Para qué quiere que le ayude Inicio. Se pregunta una sola vez, y se puede no contestar.
//
// Tres renglones: aquí se elige de un vistazo. Quien lo quiera ver con calma lo tiene en «Mi
// Inicio».
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { EXPERIENCIAS, type Experiencia } from '@modules/agenda/models/organizacion';
import { Boton } from '@shared/components/Boton';
import { Fila } from '@shared/components/Fila';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

import { ASPECTO_DE_EXPERIENCIA } from './aspectoDeModulos';

export interface PropsElegirExperiencia {
  readonly alElegir: (experiencia: Experiencia) => void;
  /** Que siga como está. Sin esto no se ofrece. */
  readonly alDejarlo?: () => void;
}

export function ElegirExperiencia({ alElegir, alDejarlo }: PropsElegirExperiencia) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  return (
    <Superficie separacion="xs">
      <Texto
        nivel="tituloSecundario"
        serif
        accessibilityRole="header"
        style={{ fontSize: 20, lineHeight: 26 }}
      >
        {t('miInicio.pregunta.titulo')}
      </Texto>
      <Texto nivel="nota" tono="secundario">
        {t('miInicio.pregunta.detalle')}
      </Texto>
      <View style={{ marginTop: espaciado.sm }}>
        {EXPERIENCIAS.map((experiencia) => (
          <Fila
            key={experiencia}
            {...ASPECTO_DE_EXPERIENCIA[experiencia]}
            titulo={t(`miInicio.experiencias.${experiencia}.nombre`)}
            detalle={t(`miInicio.experiencias.${experiencia}.breve`)}
            alPulsar={() => alElegir(experiencia)}
          />
        ))}
      </View>
      {alDejarlo === undefined ? null : (
        <Boton
          compacto
          variante="texto"
          etiqueta={t('miInicio.pregunta.dejarlo')}
          onPress={alDejarlo}
        />
      )}
    </Superficie>
  );
}
