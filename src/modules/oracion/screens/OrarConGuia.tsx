// Orar sin tener nada apuntado: la oración de hoy, la misma que propone «Tu camino de hoy», una
// frase cada vez y de noche.
//
// Lo que se lee invita y se calla: no responde por Dios ni dice qué se tiene que sentir
// (invariante 11). Y no se anota que se haya orado (invariante 12).
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { DeNoche, Frase } from '@shared/components/DeNoche';
import { MOMENTOS_DE } from '../models/guiada';
import { acompanamientoDe } from '@modules/pulso/models/pulso';
import { Texto } from '@shared/components/Texto';

import type { OracionDeHoy } from '../hooks/useOracionDeHoy';

/** Se ha venido a orar: van todos. Quien quiera menos, cierra cuando quiera. */
const MOMENTOS = MOMENTOS_DE.conCalma;

export interface PropsOrarConGuia {
  readonly oracion: OracionDeHoy;
  /** Se ha llegado al final, o se deja aquí: da igual, y no se distingue. */
  readonly alCerrar: () => void;
}

export function OrarConGuia({ oracion, alCerrar }: PropsOrarConGuia) {
  const { t } = useTranslation();
  // Con la que se empezó: a medianoche no se cambia de oración a quien está orando.
  const [{ tema, estado }] = useState(oracion);
  const [cual, setCual] = useState(0);
  const momento = MOMENTOS[cual] ?? 'habla';
  const esElUltimo = cual >= MOMENTOS.length - 1;
  return (
    <DeNoche
      clave={momento}
      alAtras={cual === 0 ? null : () => setCual(cual - 1)}
      alCerrar={alCerrar}
      principal={{
        etiqueta: t(esElUltimo ? 'oracion.momento.amen' : 'oracion.momento.seguir'),
        alPulsar: esElUltimo ? alCerrar : () => setCual(cual + 1),
      }}
    >
      <Frase
        titulo={t(`camino.oracion.${tema}.${momento}.titulo`)}
        texto={t(`camino.oracion.${tema}.${momento}.texto`)}
      />
      {momento === 'habla' && estado !== null ? (
        // Las que se le proponen, para quien no encuentra las suyas.
        <Texto nivel="lectura" serif selectable style={{ textAlign: 'center', maxWidth: 320 }}>
          {t(acompanamientoDe(estado).claveOracion)}
        </Texto>
      ) : null}
    </DeNoche>
  );
}
