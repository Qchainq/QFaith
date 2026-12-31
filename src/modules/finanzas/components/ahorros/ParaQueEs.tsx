// Por dónde empezar: para qué es. Con una línea que diga qué se gana, y no solo cómo se llama.
import { useTranslation } from 'react-i18next';

import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Texto } from '@shared/components/Texto';
import { PARA_QUE_SE_AHORRA, type ParaQueSeAhorra } from '@shared/services/contenido/finanzas';

import { ASPECTO_DE_AHORRO } from '../aspecto';

export function ParaQueEs({ alElegir }: { readonly alElegir: (para: ParaQueSeAhorra) => void }) {
  const { t } = useTranslation();
  return (
    <>
      <Texto nivel="tituloSecundario" serif accessibilityRole="header">
        {t('finanzas.ahorros.escribir.paraQue')}
      </Texto>
      <Texto tono="secundario">{t('finanzas.ahorros.escribir.paraQueDetalle')}</Texto>
      <GrupoFilas>
        {PARA_QUE_SE_AHORRA.map((para) => (
          <Fila
            key={para}
            {...ASPECTO_DE_AHORRO[para]}
            titulo={t(`finanzas.paraQueSeAhorra.${para}`)}
            detalle={t(`finanzas.ahorros.ideas.${para}`)}
            alPulsar={() => alElegir(para)}
          />
        ))}
      </GrupoFilas>
    </>
  );
}
