// Lo que ayuda a organizarse, y que casi nadie dice al apuntar: de qué es, cuánto corre y lo que
// se tarda en llegar.
import { useTranslation } from 'react-i18next';

import { Opciones } from '@shared/components/Opciones';
import { Texto } from '@shared/components/Texto';
import {
  AMBITOS,
  PRIORIDADES,
  type Ambito,
  type Prioridad,
} from '@shared/services/contenido/agenda';

import { useDuracionLegible } from '../organizar/aspecto';
import { CampoDeMinutos } from '../organizar/CampoDeMinutos';

const DE_CAMINO = [10, 20, 30, 45, 60] as const;

export function DeQueEs({
  ambito,
  seSobrentiende,
  alElegir,
}: {
  readonly ambito: Ambito | null;
  /** Lo que ya se sabe sin decirlo: el tiempo con la familia es de la familia. */
  readonly seSobrentiende: Ambito | null;
  readonly alElegir: (ambito: Ambito | null) => void;
}) {
  const { t } = useTranslation();
  return (
    <Opciones<Ambito | null>
      titulo={t('agenda.escribir.ambito')}
      opciones={[
        ...(seSobrentiende === null
          ? [{ valor: null, etiqueta: t('agenda.escribir.noDecirlo') }]
          : []),
        ...AMBITOS.map((valor) => ({ valor, etiqueta: t(`agenda.ambitos.${valor}`) })),
      ]}
      valor={ambito ?? seSobrentiende}
      alElegir={alElegir}
    />
  );
}

export function LaPrioridad({
  prioridad,
  alElegir,
}: {
  readonly prioridad: Prioridad | null;
  readonly alElegir: (prioridad: Prioridad | null) => void;
}) {
  const { t } = useTranslation();
  const cual = prioridad ?? 'normal';
  return (
    <>
      <Opciones
        titulo={t('agenda.escribir.prioridad')}
        opciones={PRIORIDADES.map((valor) => ({
          valor,
          etiqueta: t(`agenda.prioridades.${valor}`),
        }))}
        valor={cual}
        // La normal es no decir nada.
        alElegir={(elegida) => alElegir(elegida === 'normal' ? null : elegida)}
      />
      <Texto nivel="nota" tono="secundario" accessibilityLiveRegion="polite">
        {t(`agenda.escribir.comoElegir.${cual}`)}
      </Texto>
    </>
  );
}

export function ElTraslado({
  traslado,
  deOtraVez,
  alElegir,
}: {
  readonly traslado: number | null;
  /** Lo que se dijo otra vez de ese lugar. */
  readonly deOtraVez: number | null;
  readonly alElegir: (minutos: number | null) => void;
}) {
  const { t } = useTranslation();
  const duracion = useDuracionLegible();
  return (
    <>
      <CampoDeMinutos
        titulo={t('agenda.escribir.traslado')}
        medidas={
          deOtraVez === null || DE_CAMINO.some((una) => una === deOtraVez)
            ? DE_CAMINO
            : [...DE_CAMINO, deOtraVez]
        }
        sinDecir={t('agenda.escribir.sinTraslado')}
        valor={traslado}
        alElegir={alElegir}
      />
      {deOtraVez === null ? null : (
        <Texto nivel="nota" tono="secundario">
          {t('agenda.escribir.otraVez', { cuanto: duracion(deOtraVez) })}
        </Texto>
      )}
    </>
  );
}
