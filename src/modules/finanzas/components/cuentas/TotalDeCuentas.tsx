// Lo que suman las cuentas de una moneda. Lo de ahorro, en su línea: no es para gastar.
import { useTranslation } from 'react-i18next';

import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';

import { useDinero } from '../../hooks/useDinero';
import type { CuentasDeUnaMoneda } from '../../use-cases/lasCuentas';
import { Cifra } from '../Cifra';

export interface PropsTotalDeCuentas {
  readonly suyas: CuentasDeUnaMoneda;
  /** Hay más de una moneda a la vista: se dice cuál es esta. */
  readonly conMoneda: boolean;
}

export function TotalDeCuentas({ suyas, conMoneda }: PropsTotalDeCuentas) {
  const { t } = useTranslation();
  const { dinero } = useDinero();
  const { moneda, paraUsar, suman, apartado, guardan, paraGuardar } = suyas;
  const soloAhorro = paraUsar.length === 0;
  const rotulo = t(`finanzas.cuentas.${soloAhorro ? 'enAhorro' : 'enTusCuentas'}`);
  return (
    <Superficie separacion="xs">
      <Texto nivel="nota" tono="secundario">
        {conMoneda ? `${rotulo} · ${moneda}` : rotulo}
      </Texto>
      <Cifra valor={soloAhorro ? guardan : suman} moneda={moneda} nivel="tituloPrincipal" serif />
      {apartado === 0 ? null : (
        <Texto nivel="nota" tono="secundario">
          {t('finanzas.cuentas.conApartado', { cuanto: dinero(apartado, moneda) })}
        </Texto>
      )}
      {soloAhorro || paraGuardar.length === 0 ? null : (
        <Texto nivel="nota" tono="secundario">
          {t('finanzas.cuentas.ademasAhorro', { cuanto: dinero(guardan, moneda) })}
        </Texto>
      )}
    </Superficie>
  );
}
