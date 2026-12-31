// Algo que pensar con lo que se ha leído, y una pregunta para quedarse con ella. No se contesta
// aquí ni se guarda: quien quiera escribirlo tiene su diario.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Boton } from '@shared/components/Boton';
import { Ilustracion } from '@shared/components/Ilustracion';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

export interface PropsPasoReflexion {
  /** Ya traducidas por quien llama. */
  readonly reflexion: string;
  readonly pregunta: string;
  readonly alEscribir?: (() => void) | undefined;
}

export function PasoReflexion({ reflexion, pregunta, alEscribir }: PropsPasoReflexion) {
  const { t } = useTranslation();
  const { espaciado, tono } = useTema();
  return (
    <View style={{ flexGrow: 1, justifyContent: 'center', gap: espaciado.lg }}>
      <View style={{ alignItems: 'center' }}>
        <Ilustracion icono="reflexion" tinte={tono} tamano="pequena" />
      </View>
      <Texto nivel="lectura" serif>
        {reflexion}
      </Texto>
      <Superficie tinte={tono} separacion="sm">
        <Texto nivel="etiqueta">{t('pulso.recorrido.paraQuedarse')}</Texto>
        <Texto nivel="lectura" serif>
          {pregunta}
        </Texto>
        {alEscribir === undefined ? null : (
          <View style={{ alignItems: 'flex-start' }}>
            <Boton
              variante="texto"
              compacto
              icono="diario"
              etiqueta={t('pulso.recorrido.enElDiario')}
              onPress={alEscribir}
            />
          </View>
        )}
      </Superficie>
    </View>
  );
}
