// Pasajes que se citan fuera de la Biblia. Tocar uno es leerlo.
import { useTranslation } from 'react-i18next';

import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import {
  claveDeReferencia,
  referenciaLegible,
  type Referencia,
} from '@shared/services/contenido/referencia';

export interface PropsFilasDePasajes {
  readonly pasajes: readonly Referencia[];
  /** Qué son. Ya traducido por quien llama. */
  readonly detalle?: string;
  readonly alLeer?: ((pasaje: Referencia) => void) | undefined;
  readonly alQuitar?: (pasaje: Referencia) => void;
}

export function FilasDePasajes({ pasajes, detalle, alLeer, alQuitar }: PropsFilasDePasajes) {
  const { t } = useTranslation();
  return (
    <GrupoFilas>
      {pasajes.map((pasaje) => {
        const legible = referenciaLegible(t, pasaje);
        return (
          <Fila
            key={claveDeReferencia(pasaje)}
            icono="biblia"
            tinte="azul"
            titulo={legible}
            {...(detalle === undefined ? {} : { detalle })}
            {...(alLeer === undefined ? {} : { alPulsar: () => alLeer(pasaje) })}
            {...(alQuitar === undefined
              ? {}
              : {
                  quitar: {
                    nombre: t('biblia.enlazar.quitar', { pasaje: legible }),
                    alPulsar: () => alQuitar(pasaje),
                  },
                })}
          />
        );
      })}
    </GrupoFilas>
  );
}
