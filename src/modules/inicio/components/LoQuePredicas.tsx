// Lo próximo que se va a predicar, y por dónde se va. Sin contar lo que falta ni los días que
// quedan: se dice cuándo es y desde dónde se sigue.
import { useTranslation } from 'react-i18next';

import { useCuando } from '@modules/predicaciones/components/cuando';
import type { Predicacion } from '@modules/predicaciones/models/predicacion';
import { paradaEnLaQueVa } from '@modules/predicaciones/use-cases/paradas';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';

export interface PropsLoQuePredicas {
  readonly predicacion: Predicacion;
  readonly hoy: string;
  readonly alAbrir: () => void;
}

export function LoQuePredicas({ predicacion, hoy, alAbrir }: PropsLoQuePredicas) {
  const { t } = useTranslation();
  const cuando = useCuando(hoy)(predicacion);
  const parada = t(`predicaciones.paradas.${paradaEnLaQueVa(predicacion)}.nombre`);
  return (
    <GrupoFilas>
      <Fila
        icono="predicacion"
        tinte="azul"
        titulo={predicacion.titulo}
        detalle={[cuando, t('predicaciones.lista.vasPor', { parada })].filter(Boolean).join(' · ')}
        alPulsar={alAbrir}
      />
    </GrupoFilas>
  );
}
