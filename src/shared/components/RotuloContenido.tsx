// Qué es y cómo se llama, en dos líneas, para una lista de cosas distintas.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { textoDelDato } from '@shared/components/ContenidoDescrito';
import { Texto } from '@shared/components/Texto';
import { rotuloDe, type Descripcion } from '@shared/services/contenido/describirContenido';
import { referenciaLegible } from '@shared/services/contenido/referencia';

export interface PropsRotuloContenido {
  readonly contenido: Descripcion;
  /** El nombre del hábito o de la petición de la que cuelga, si cuelga de algo. */
  readonly de?: string | null;
}

export function RotuloContenido({ contenido, de = null }: PropsRotuloContenido) {
  const { t, i18n } = useTranslation();
  const { referencia } = contenido;
  // Lo que no tiene ni título ni texto se reconoce por el pasaje que marca.
  const rotulo =
    rotuloDe(contenido) ?? (referencia === null ? null : referenciaLegible(t, referencia));

  const detalles = [
    t(`contenido.tipos.${contenido.tipo}`),
    ...(contenido.protegida ? [t('contenido.protegida')] : []),
    ...(contenido.identidad === null ? [] : [textoDelDato(t, i18n.language, contenido.identidad)]),
    ...(de === null ? [] : [t('contenido.de', { titulo: de })]),
  ];

  return (
    <View>
      {rotulo === null ? null : <Texto nivel="subtitulo">{rotulo}</Texto>}
      <Texto nivel="nota" tono="secundario">
        {detalles.join(' · ')}
      </Texto>
      {contenido.legible ? null : (
        <Texto nivel="nota" tono="secundario">
          {t('contenido.ilegible')}
        </Texto>
      )}
    </View>
  );
}
