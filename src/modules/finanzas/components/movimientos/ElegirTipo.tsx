// Qué fue: un gasto, un ingreso, un traspaso… Solo salen los que se pueden hacer: sin deudas no se
// ofrece pagar una.
import { useTranslation } from 'react-i18next';

import { Opciones } from '@shared/components/Opciones';
import type { TipoDeMovimiento } from '@shared/services/contenido/finanzas';

import type { Finanzas } from '../../models/finanzas';
import { useEnFinanzas } from '../../services/contextoFinanzas';

function losQueSePueden({ cuentas, deudas, ahorros }: Finanzas): readonly TipoDeMovimiento[] {
  const abiertas = cuentas.filter(({ cerrada }) => !cerrada).length;
  const conAhorro = ahorros.some(({ cerrado }) => !cerrado);
  return [
    'gasto',
    'ingreso',
    ...(abiertas > 1 ? (['traspaso'] as const) : []),
    ...(conAhorro ? (['aporte', 'retiro'] as const) : []),
    ...(deudas.length > 0 ? (['pago', 'prestamo'] as const) : []),
  ];
}

export interface PropsElegirTipo {
  readonly valor: TipoDeMovimiento;
  readonly alElegir: (tipo: TipoDeMovimiento) => void;
}

export function ElegirTipo({ valor, alElegir }: PropsElegirTipo) {
  const { t } = useTranslation();
  const { finanzas } = useEnFinanzas();
  const hay = losQueSePueden(finanzas);
  const vistos = hay.includes(valor) ? hay : [valor, ...hay];
  return (
    <Opciones
      enLinea
      opciones={vistos.map((tipo) => ({
        valor: tipo,
        etiqueta: t(`finanzas.movimientos.tipos.${tipo}`),
      }))}
      valor={valor}
      alElegir={alElegir}
    />
  );
}
