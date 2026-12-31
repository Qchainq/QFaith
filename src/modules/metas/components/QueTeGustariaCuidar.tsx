// La primera vez, sin ninguna meta: tres que se eligen de un toque. Va al pie del camino, y lo que
// se elige pasa a ser parte de él.
import { useTranslation } from 'react-i18next';

import { Ficha } from '@shared/components/Ficha';
import { PreguntaConFichas } from '@shared/components/PreguntaConFichas';

import { SUGERENCIAS, type ClaseDeMeta } from '../models/meta';
import { ASPECTO_DE_META } from './aspecto';

export interface PropsQueTeGustariaCuidar {
  /** Se guarda tal cual: cuánto y cada cuándo se cambian después. */
  readonly alElegir: (clase: ClaseDeMeta) => void;
  readonly alElegirOtra: () => void;
}

export function QueTeGustariaCuidar({ alElegir, alElegirOtra }: PropsQueTeGustariaCuidar) {
  const { t } = useTranslation();
  const clases = SUGERENCIAS.flatMap(({ clase }) => (clase === null ? [] : [clase]));
  return (
    <PreguntaConFichas titulo={t('metas.invita.titulo')} detalle={t('metas.invita.detalle')}>
      {clases.map((clase) => {
        const nombre = t(`metas.clases.${clase}`);
        return (
          <Ficha
            key={clase}
            accion
            // Sin su dibujo: así caben de dos en dos.
            tinte={ASPECTO_DE_META[clase].tono}
            etiqueta={nombre}
            // Que no se confunda con ir a hacerlo: el diario también se abre desde el «+».
            nombre={t('metas.invita.elegir', { nombre })}
            alPulsar={() => alElegir(clase)}
          />
        );
      })}
      <Ficha accion suelta etiqueta={t('metas.invita.otra')} alPulsar={alElegirOtra} />
    </PreguntaConFichas>
  );
}
