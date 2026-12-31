// Tocar una respuesta en Inicio ya es responder. Por eso aquí están a mano las dos cosas que
// antes se decidían primero: era otra, o hay algo más que contar.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Boton } from '@shared/components/Boton';
import { Pareja } from '@shared/components/Pareja';
import { useTema } from '@shared/theme/ProveedorTema';

export interface PropsCambiarOContar {
  readonly alCambiar: () => void;
  /** `undefined` si lo que se contó no se puede abrir en este teléfono. */
  readonly alContar: (() => void) | undefined;
}

export function CambiarOContar({ alCambiar, alContar }: PropsCambiarOContar) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const cambiar = (
    <Boton variante="texto" compacto etiqueta={t('pulso.cambiar')} onPress={alCambiar} />
  );
  // Lo que se toca ya trae aire por dentro. Sumado al de la pantalla, en un teléfono pequeño se
  // llevaba la lectura fuera de la vista.
  return (
    <View style={{ marginVertical: -espaciado.sm - espaciado.xs }}>
      {alContar === undefined ? (
        cambiar
      ) : (
        <Pareja>
          {cambiar}
          <Boton variante="texto" compacto etiqueta={t('pulso.contar')} onPress={alContar} />
        </Pareja>
      )}
    </View>
  );
}
