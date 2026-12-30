// Por dónde empezar: tres metas ya dichas enteras, y «Otra cosa». Tocar una la deja escrita, y
// solo falta guardarla.
import { useTranslation } from 'react-i18next';

import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';

import { SUGERENCIAS, type ClaseDeMeta } from '../models/meta';
import { fraseEntera } from '../use-cases/frases';
import { ASPECTO_DE_META } from './aspecto';

export interface PropsSugerenciasDeMeta {
  /** `null` es otra cosa: se elige dentro. */
  readonly alElegir: (clase: ClaseDeMeta | null) => void;
}

export function SugerenciasDeMeta({ alElegir }: PropsSugerenciasDeMeta) {
  const { t, i18n } = useTranslation();
  return (
    <GrupoFilas>
      {SUGERENCIAS.map((una) => {
        const { clase } = una;
        if (clase === null) return null;
        const { icono, tono } = ASPECTO_DE_META[clase];
        return (
          <Fila
            key={clase}
            icono={icono}
            tinte={tono}
            titulo={fraseEntera(t, i18n.language, una)}
            alPulsar={() => alElegir(clase)}
          />
        );
      })}
      <Fila
        icono="anadir"
        tinte="neutro"
        titulo={t('metas.invita.otra')}
        alPulsar={() => alElegir(null)}
      />
    </GrupoFilas>
  );
}
