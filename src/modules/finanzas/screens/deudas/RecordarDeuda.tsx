// Haber terminado de pagar una deuda, en el Memorial.
import { useTranslation } from 'react-i18next';

import { RecordarEnElMemorial } from '../../components/pagos/RecordarEnElMemorial';
import { YaNoEsta } from '../../components/pagos/YaNoEsta';
import { useEnFinanzas } from '../../services/contextoFinanzas';
import { saldadaEl } from '../../use-cases/comoVaLaDeuda';

export function RecordarDeuda({ id }: { readonly id: string }) {
  const { t } = useTranslation();
  const { finanzas, hoy } = useEnFinanzas();
  const deuda = finanzas.deudas.find((una) => una.id === id);
  if (deuda === undefined) {
    return <YaNoEsta titulo={t('finanzas.deudas.titulo')} icono="tarjeta" />;
  }
  return (
    <RecordarEnElMemorial
      de="deuda"
      id={id}
      nombre={deuda.acreedor}
      personas={deuda.tipo === 'persona' ? [deuda.acreedor] : []}
      ocurrioEl={saldadaEl(deuda, finanzas.movimientos) ?? hoy}
      recuerdo={deuda.recuerdo}
    />
  );
}
