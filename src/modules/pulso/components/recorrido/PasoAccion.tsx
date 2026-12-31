// Algo pequeño, para hoy y que se puede hacer de verdad. Se escribe aquí mismo o se deja
// apuntado; y si no sale, no se pregunta por ello.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Boton } from '@shared/components/Boton';
import { Ilustracion } from '@shared/components/Ilustracion';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

export interface PropsPasoAccion {
  /** Ya traducida por quien llama. */
  readonly accion: string;
  /** Lo que se propone es escribir. */
  readonly alEscribir?: (() => void) | undefined;
  readonly alApuntar?: (() => void) | undefined;
}

export function PasoAccion({ accion, alEscribir, alApuntar }: PropsPasoAccion) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  return (
    <View style={{ flexGrow: 1, justifyContent: 'center', gap: espaciado.lg }}>
      <View style={{ alignItems: 'center', gap: espaciado.lg }}>
        <Ilustracion icono="hoja" tinte="oliva" tamano="pequena" />
        <Texto nivel="tituloSecundario" serif style={{ textAlign: 'center', maxWidth: 420 }}>
          {accion}
        </Texto>
        <Texto nivel="nota" tono="secundario" style={{ textAlign: 'center' }}>
          {t('pulso.recorrido.siNoSale')}
        </Texto>
      </View>
      {alEscribir === undefined && alApuntar === undefined ? null : (
        <View style={{ gap: espaciado.sm }}>
          {alEscribir === undefined ? null : (
            <Boton
              variante="secundario"
              icono="diario"
              etiqueta={t('pulso.recorrido.escribirlo')}
              onPress={alEscribir}
            />
          )}
          {alApuntar === undefined ? null : (
            <Boton
              variante={alEscribir === undefined ? 'secundario' : 'texto'}
              icono="calendario"
              etiqueta={t('pulso.recorrido.apuntarlo')}
              onPress={alApuntar}
            />
          )}
        </View>
      )}
    </View>
  );
}
