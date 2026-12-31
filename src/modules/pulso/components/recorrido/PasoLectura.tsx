// El pasaje, con lo que dice. Si no se puede tener aquí se dice por qué, y se puede abrir en la
// Biblia: quien ha venido a leer no se queda delante de un hueco.
import { useTranslation } from 'react-i18next';

import { TextoDelPasaje } from '@modules/biblia/components/TextoDelPasaje';
import { Boton } from '@shared/components/Boton';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { referenciaLegible, type Referencia } from '@shared/services/contenido/referencia';

/** La historia de Lucas 15, entera. De un salmo largo se lee el principio, y el resto se pide. */
const VERSICULOS = 14;

export interface PropsPasoLectura {
  readonly referencia: Referencia;
  readonly alLeer: (referencia: Referencia) => void;
}

export function PasoLectura({ referencia, alLeer }: PropsPasoLectura) {
  const { t } = useTranslation();
  return (
    <Superficie separacion="md">
      <Texto nivel="tituloSecundario" serif accessibilityRole="header">
        {referenciaLegible(t, referencia)}
      </Texto>
      <TextoDelPasaje pasaje={referencia} comoMucho={VERSICULOS} />
      <Boton
        variante="secundario"
        icono="biblia"
        etiqueta={t('pulso.recorrido.enLaBiblia')}
        onPress={() => alLeer(referencia)}
      />
    </Superficie>
  );
}
