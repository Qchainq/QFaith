// Haber llegado a lo que se quería ahorrar, en el Memorial.
import { useTranslation } from 'react-i18next';

import { RecordarEnElMemorial } from '../../components/pagos/RecordarEnElMemorial';
import { YaNoEsta } from '../../components/pagos/YaNoEsta';
import { useEnFinanzas } from '../../services/contextoFinanzas';

export function RecordarAhorro({ id }: { readonly id: string }) {
  const { t } = useTranslation();
  const { finanzas, hoy } = useEnFinanzas();
  const ahorro = finanzas.ahorros.find((uno) => uno.id === id);
  if (ahorro === undefined) {
    return <YaNoEsta titulo={t('finanzas.ahorros.titulo')} icono="brote" />;
  }
  // El día en que se llegó es el de lo último que se apartó.
  const elUltimo = finanzas.movimientos.find(
    ({ tipo, ahorroId }) => tipo === 'aporte' && ahorroId === id,
  );
  return (
    <RecordarEnElMemorial
      de="ahorro"
      id={id}
      nombre={ahorro.nombre}
      personas={[]}
      ocurrioEl={elUltimo?.dia ?? hoy}
      recuerdo={ahorro.recuerdo}
    />
  );
}
