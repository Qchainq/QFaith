// Las cuatro partes de un día guiado, con lo que piden el primero. Es lo que distingue estos
// planes de una lista de capítulos, y se ve antes de empezar.
import { useTranslation } from 'react-i18next';

import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Renglon } from '@shared/components/Renglon';
import { enumerar } from '@shared/i18n/enumerar';
import { referenciaLegible } from '@shared/services/contenido/referencia';

import { comoReferencia } from '../../models/plan';
import type { DiaConGuia } from '../../use-cases/loGuiado';
import { PARTES_DEL_DIA } from '../guiado/partesDelDia';

export function AsiEsUnDia({ dia }: { readonly dia: DiaConGuia }) {
  const { t, i18n } = useTranslation();
  const pide = {
    lee: enumerar(
      dia.referencias.map((una) => referenciaLegible(t, comoReferencia(una))),
      i18n.language,
    ),
    reflexiona: dia.preguntas[0] ?? '',
    ora: t('planes.ficha.oracion'),
    haz: dia.guia.accion,
  };
  return (
    <GrupoFilas>
      {PARTES_DEL_DIA.map(({ parte, ...aspecto }) => (
        <Renglon
          key={parte}
          {...aspecto}
          titulo={t(`planes.guiado.partes.${parte}`)}
          detalle={pide[parte]}
        />
      ))}
    </GrupoFilas>
  );
}
