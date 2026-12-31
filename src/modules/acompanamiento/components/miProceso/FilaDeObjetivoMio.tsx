// Un objetivo visto por quien es acompañado: en qué está es lo que ha dicho ella.
import { useTranslation } from 'react-i18next';

import { Texto } from '@shared/components/Texto';

import type { ObjetivoMio } from '../../use-cases/participar';
import { FilaDeObjetivo } from '../FilaDeObjetivo';

/** Cómo se dice, en `miProceso.objetivos.estados`. */
export const dichoDeUno = ({ estado, respuesta }: ObjetivoMio): string =>
  respuesta !== null
    ? estado
    : estado === 'acordado'
      ? 'acordadoJuntos'
      : estado === 'porHablar'
        ? 'propuesto'
        : estado;

export function FilaDeObjetivoMio({
  objetivo,
  quien,
  hoy,
  alPulsar,
}: {
  readonly objetivo: ObjetivoMio;
  readonly quien: string;
  readonly hoy: string;
  readonly alPulsar?: (() => void) | undefined;
}) {
  const { t } = useTranslation();
  return (
    <FilaDeObjetivo
      objetivo={objetivo}
      hoy={hoy}
      quien={objetivo.loPropuseYo ? t('miProceso.objetivos.loPropusiste') : undefined}
      textoDeEstado={t(`miProceso.objetivos.estados.${dichoDeUno(objetivo)}`)}
      alPulsar={alPulsar}
    >
      {objetivo.todaviaAcordado ? (
        <Texto nivel="nota" tono="secundario">
          {t('miProceso.objetivos.todaviaNoSabe', { quien })}
        </Texto>
      ) : null}
    </FilaDeObjetivo>
  );
}
