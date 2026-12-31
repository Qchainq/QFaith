// Lo que conviene saber del tiempo que se ha elegido: que sobra, o que son lecturas muy largas.
//
// No corrige nada: se dice, se ofrece otro de un toque, y quien lo quiera así sigue adelante.
import { useTranslation } from 'react-i18next';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';

import { useFrasesDelPlan } from '../hooks/useFrasesDelPlan';
import type { Plazo } from '../models/calendarioDelPlan';
import type { Propuesta } from '../use-cases/proponerPlan';

export interface PropsAvisosDelPlazo {
  readonly propuesta: Pick<Propuesta, 'sobraTiempo' | 'conEstosDias' | 'esMucho'>;
  /** En cuánto se leería con calma, si se puede ofrecer. */
  readonly conCalma?: Plazo | null;
  readonly hoy: string;
  readonly alElegirDias: (dias: number[]) => void;
  readonly alElegirPlazo?: (plazo: Plazo) => void;
}

/** Si hay algo que decir. Sin nada, no se le guarda sitio. */
export const hayAvisoDelPlazo = ({
  sobraTiempo,
  esMucho,
}: Pick<Propuesta, 'sobraTiempo' | 'esMucho'>): boolean => sobraTiempo || esMucho;

export function AvisosDelPlazo({
  propuesta: { sobraTiempo, conEstosDias, esMucho },
  conCalma = null,
  hoy,
  alElegirDias,
  alElegirPlazo,
}: PropsAvisosDelPlazo) {
  const { t } = useTranslation();
  const frases = useFrasesDelPlan(hoy);
  // Las dos cosas a la vez no pasan: lo que sobra se lee de capítulo en capítulo.
  if (esMucho) {
    const plazo = conCalma === null ? null : frases.plazo(conCalma);
    return (
      <Aviso
        tinte="oliva"
        icono="calendario"
        texto={
          plazo === null
            ? t('planes.propio.vista.esMuchoConMas')
            : t('planes.propio.vista.esMucho', { plazo })
        }
      >
        {plazo === null || conCalma === null || alElegirPlazo === undefined ? null : (
          <Boton
            variante="secundario"
            compacto
            etiqueta={t('planes.propio.vista.leerloEn', { plazo })}
            onPress={() => alElegirPlazo(conCalma)}
          />
        )}
      </Aviso>
    );
  }
  if (!sobraTiempo) return null;
  const dias = conEstosDias === null ? null : frases.queDias(conEstosDias);
  return (
    <Aviso
      tinte="oliva"
      icono="calendario"
      texto={[
        t('planes.propio.vista.sobraTiempo'),
        ...(dias === null ? [] : [t('planes.propio.vista.conEstosDias', { dias })]),
      ].join(' ')}
    >
      {conEstosDias === null || dias === null ? null : (
        <Boton
          variante="secundario"
          compacto
          etiqueta={t('planes.propio.vista.leerEsosDias', { dias })}
          onPress={() => alElegirDias([...conEstosDias])}
        />
      )}
    </Aviso>
  );
}
