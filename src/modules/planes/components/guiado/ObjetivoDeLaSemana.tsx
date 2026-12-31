// Lo que se busca esta semana, y poder decir que se ha vivido. Se marca cuando cada quien quiera:
// no hay fecha, y sin marcar no se dice nada.
import { useTranslation } from 'react-i18next';

import { Casilla } from '@shared/components/Casilla';
import { GrupoFilas } from '@shared/components/GrupoFilas';

import type { SemanaPorDentro } from '../../use-cases/loGuiado';

export interface PropsObjetivoDeLaSemana {
  readonly semana: SemanaPorDentro;
  readonly alMarcar: (cumplido: boolean) => void;
}

export function ObjetivoDeLaSemana({
  semana: { objetivo, cumplido },
  alMarcar,
}: PropsObjetivoDeLaSemana) {
  const { t } = useTranslation();
  return (
    <GrupoFilas>
      <Casilla
        etiqueta={objetivo}
        detalle={t(cumplido ? 'planes.guiado.objetivo.cumplido' : 'planes.guiado.objetivo.titulo')}
        marcada={cumplido}
        alCambiar={() => alMarcar(!cumplido)}
      />
    </GrupoFilas>
  );
}
