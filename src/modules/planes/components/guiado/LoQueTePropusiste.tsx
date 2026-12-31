// «La vez pasada te propusiste…»: una sola cosa, y las dos respuestas valen lo mismo.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Boton } from '@shared/components/Boton';
import { Pareja } from '@shared/components/Pareja';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

import type { LoPropuesto } from '../../use-cases/loGuiado';

export interface PropsLoQueTePropusiste {
  readonly propuesto: LoPropuesto;
  readonly ocupado: boolean;
  /** Se cumple cuando ya está apuntado. */
  readonly alContestar: (practica: 'hecha' | 'paso') => Promise<boolean>;
}

export function LoQueTePropusiste({ propuesto, ocupado, alContestar }: PropsLoQueTePropusiste) {
  const { t } = useTranslation();
  const { colores } = useTema();
  // Lo contestado se sigue viendo: si la tarjeta desapareciera, lo de debajo saltaría.
  const [dicho, setDicho] = useState<'hecha' | 'paso' | null>(null);
  const contestar = (practica: 'hecha' | 'paso') => (): void =>
    void alContestar(practica).then((apuntado) => {
      if (apuntado) setDicho(practica);
    });
  return (
    <Superficie separacion="md">
      <Texto nivel="etiqueta" style={{ color: colores.tintes.oliva.color }}>
        {t('planes.guiado.vezPasada.titulo')}
      </Texto>
      <Texto>{propuesto.accion}</Texto>
      {dicho !== null ? (
        <Texto tono="secundario" accessibilityLiveRegion="polite">
          {t(`planes.guiado.vezPasada.${dicho}`)}
        </Texto>
      ) : (
        <Pareja>
          <Boton
            variante="secundario"
            compacto
            etiqueta={t('planes.guiado.vezPasada.si')}
            deshabilitado={ocupado}
            onPress={contestar('hecha')}
          />
          <Boton
            variante="secundario"
            compacto
            etiqueta={t('planes.guiado.vezPasada.no')}
            deshabilitado={ocupado}
            onPress={contestar('paso')}
          />
        </Pareja>
      )}
    </Superficie>
  );
}
