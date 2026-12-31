// Lo primero de todo: qué semana se prepara, si ya se preparó, y lo bueno de la anterior. De lo
// que no se hizo no se dice nada: aquí se empieza de nuevo.
import { useTranslation } from 'react-i18next';

import { Aviso } from '@shared/components/Aviso';
import { Segmentos } from '@shared/components/Segmentos';
import { Texto } from '@shared/components/Texto';
import { moverDia } from '@shared/i18n/calendario';
import { enumerar } from '@shared/i18n/enumerar';

import { DIAS_DE_LA_SEMANA, lunesDe } from '../../models/organizacion';
import type { LoQueHubo } from '../../use-cases/organizar/paraLaSemana';

export interface PropsComienzoDeLaSemana {
  readonly lunes: string;
  readonly hoy: string;
  readonly yaPreparada: boolean;
  /** La de antes de la que se prepara. */
  readonly huboAntes: LoQueHubo | null;
  readonly alElegirSemana: (lunes: string) => void;
}

/** Tantas personas se nombran; del resto se dice cuántas. */
const NOMBRES = 3;

export function ComienzoDeLaSemana({
  lunes,
  hoy,
  yaPreparada,
  huboAntes,
  alElegirSemana,
}: PropsComienzoDeLaSemana) {
  const { t } = useTranslation();
  const esta = lunesDe(hoy);
  const frase = useLoQueHubo(huboAntes, lunes === esta ? 'pasada' : 'esta');
  return (
    <>
      <Segmentos
        esAjuste
        nombre={t('agenda.organizar.semana.queSemana')}
        opciones={[
          { valor: esta, etiqueta: t('agenda.organizar.semana.esta') },
          {
            valor: moverDia(esta, DIAS_DE_LA_SEMANA),
            etiqueta: t('agenda.organizar.semana.queViene'),
          },
        ]}
        valor={lunes}
        alElegir={alElegirSemana}
      />
      {yaPreparada ? (
        <Aviso clase="hecho" texto={t('agenda.organizar.semana.yaPreparada')} />
      ) : frase === null ? null : (
        <Texto tono="secundario">{frase}</Texto>
      )}
    </>
  );
}

function useLoQueHubo(hubo: LoQueHubo | null, cual: 'esta' | 'pasada'): string | null {
  const { t, i18n } = useTranslation();
  if (hubo === null) return null;
  const { personas, citas, hechas } = hubo;
  // Uno más se nombra: «y 1 más» ocupa lo mismo que su nombre.
  const nombradas =
    personas.length <= NOMBRES + 1
      ? personas
      : [
          ...personas.slice(0, NOMBRES),
          t('agenda.organizar.semana.masPersonas', { count: personas.length - NOMBRES }),
        ];
  const partes = [
    personas.length > 0
      ? t('agenda.organizar.semana.antes.con', { quien: enumerar(nombradas, i18n.language) })
      : citas > 0
        ? t('agenda.organizar.semana.antes.citas', { count: citas })
        : null,
    hechas === 0 ? null : t('agenda.organizar.semana.antes.hechas', { count: hechas }),
  ].filter((una) => una !== null);
  const [una = '', otra] = partes;
  return t(`agenda.organizar.semana.antes.${cual}`, {
    que: otra === undefined ? una : t('agenda.organizar.semana.antes.dos', { una, otra }),
  });
}
