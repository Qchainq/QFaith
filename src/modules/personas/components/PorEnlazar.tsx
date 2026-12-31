// Quienes participan y no se sabe quiénes son de la lista. Una línea por cada una, sin prisa.
import { useTranslation } from 'react-i18next';

import { useMentorias } from '@modules/iglesia/hooks/useIglesia';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';

import type { PorEnlazar as UnaPorEnlazar } from '../use-cases/porEnlazar';

export interface PropsPorEnlazar {
  readonly quienes: readonly UnaPorEnlazar[];
  readonly alAbrir: (acompanamientoId: string) => void;
}

/** De quien aún no se ha presentado se mira cómo se llama en la iglesia. Al menos una. */
export function PorEnlazar(props: PropsPorEnlazar) {
  return props.quienes.some(({ nombre }) => nombre === null) ? (
    <ConLosDeLaIglesia {...props} />
  ) : (
    <FilasPorEnlazar {...props} />
  );
}

function ConLosDeLaIglesia({ quienes, alAbrir }: PropsPorEnlazar) {
  const mentorias = useMentorias().data;
  return (
    <FilasPorEnlazar
      quienes={quienes.map((una) => ({
        ...una,
        nombre:
          una.nombre ?? mentorias?.find(({ id }) => id === una.acompanamientoId)?.nombre ?? null,
      }))}
      alAbrir={alAbrir}
    />
  );
}

export function FilasPorEnlazar({ quienes, alAbrir }: PropsPorEnlazar) {
  const { t } = useTranslation();
  return (
    <GrupoFilas>
      {quienes.map(({ acompanamientoId, nombre }) => (
        <Fila
          key={acompanamientoId}
          icono="persona"
          tinte="arcilla"
          titulo={t('acompanamiento.enlazar.participa', {
            quien: nombre ?? t('acompanamiento.enlazar.alguien'),
          })}
          detalle={t('personas.lista.porEnlazar.detalle')}
          alPulsar={() => alAbrir(acompanamientoId)}
        />
      ))}
    </GrupoFilas>
  );
}
