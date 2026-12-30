// Enlazar pasajes a lo que se está escribiendo.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Rotulo } from '@shared/components/Rotulo';
import type { Referencia } from '@shared/services/contenido/referencia';
import { useTema } from '@shared/theme/ProveedorTema';

import { CampoDePasaje, type PropsCampoDePasaje } from './CampoDePasaje';
import { FilasDePasajes } from './FilasDePasajes';

export interface PropsSeccionPasajes extends Omit<PropsCampoDePasaje, 'siempreAbierto'> {
  readonly alLeer?: ((pasaje: Referencia) => void) | undefined;
}

export function SeccionPasajes({ alLeer, ...campo }: PropsSeccionPasajes) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const {
    alCambiar,
    escritos: { pasajes },
  } = campo;
  return (
    <View style={{ gap: espaciado.sm }}>
      <Rotulo texto={t('biblia.enlazar.titulo')} opcional />
      {pasajes.length === 0 ? null : (
        <FilasDePasajes
          pasajes={pasajes}
          alLeer={alLeer}
          alQuitar={(uno) => alCambiar({ pasajes: pasajes.filter((otro) => otro !== uno) })}
        />
      )}
      <CampoDePasaje {...campo} />
    </View>
  );
}
