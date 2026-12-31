// La Palabra: el pasaje, en la traducción de cada quien, y qué enseña.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { TextoDelPasaje } from '@modules/biblia/components/TextoDelPasaje';
import { Boton } from '@shared/components/Boton';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { referenciaLegible } from '@shared/services/contenido/referencia';

import type { Tema } from '../../models/temas';
import { useEnFinanzas } from '../../services/contextoFinanzas';

export function LaPalabra({ tema }: { readonly tema: Tema }) {
  const { t } = useTranslation();
  const { afuera } = useEnFinanzas();
  const { id, pasaje, tinte } = tema;
  return (
    <Seccion
      titulo={t('finanzas.mayordomia.partes.palabra.titulo')}
      descripcion={t('finanzas.mayordomia.partes.palabra.descripcion')}
    >
      <Superficie tinte={tinte} separacion="md">
        <Texto nivel="subtitulo" serif>
          {referenciaLegible(t, pasaje)}
        </Texto>
        <TextoDelPasaje pasaje={pasaje} />
        <View style={{ alignItems: 'flex-start' }}>
          <Boton
            compacto
            variante="texto"
            icono="biblia"
            etiqueta={t('finanzas.mayordomia.leerEnSuCapitulo')}
            onPress={() => afuera({ a: 'biblia', pasaje })}
          />
        </View>
      </Superficie>
      <Texto selectable>{t(`finanzas.mayordomia.temas.${id}.palabra`)}</Texto>
    </Seccion>
  );
}
