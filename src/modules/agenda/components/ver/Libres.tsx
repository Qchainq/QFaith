// Los ratos libres de un día, en una línea debajo de lo que hay. Tocar uno apunta algo en él.
//
// No van entre las citas: uno por cada hueco haría el doble de larga la lista que se ha venido a
// leer.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Ficha, Fichas } from '@shared/components/Ficha';
import { Texto } from '@shared/components/Texto';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

import type { Hueco } from '../../use-cases/organizar/huecos';
import { useDeQueHoraAQueHora } from '../aspecto';

export interface PropsLibres {
  readonly huecos: readonly Hueco[];
  readonly alApuntarEn: (hueco: Hueco) => void;
}

export function Libres({ huecos, alApuntarEn }: PropsLibres) {
  const { t } = useTranslation();
  const horas = useDeQueHoraAQueHora();
  if (huecos.length === 0) return null;
  return (
    <Fichas enLinea>
      <View style={{ minHeight: AREA_TACTIL_MINIMA, justifyContent: 'center' }}>
        <Texto nivel="nota" tono="secundario">
          {t('agenda.ver.libre.titulo')}
        </Texto>
      </View>
      {huecos.map((hueco) => {
        const escrito = horas(hueco) ?? '';
        return (
          <Ficha
            key={hueco.hora}
            accion
            etiqueta={escrito}
            nombre={t('agenda.ver.libre.apuntar', { horas: escrito })}
            alPulsar={() => alApuntarEn(hueco)}
          />
        );
      })}
    </Fichas>
  );
}
