// «8 meses», «2 años», «3 años y 2 meses»: treinta y ocho meses no dicen nada a nadie.
import { useTranslation } from 'react-i18next';

const MESES_DEL_ANO = 12;

export function useCuantoDura() {
  const { t } = useTranslation();
  return (meses: number): string => {
    const anos = Math.floor(meses / MESES_DEL_ANO);
    const sueltos = meses % MESES_DEL_ANO;
    const enMeses = t('finanzas.deudas.plan.meses', { count: sueltos });
    if (anos === 0) return enMeses;
    const enAnos = t('finanzas.deudas.plan.anos', { count: anos });
    return sueltos === 0
      ? enAnos
      : t('finanzas.deudas.plan.anosYMeses', { anos: enAnos, meses: enMeses });
  };
}
