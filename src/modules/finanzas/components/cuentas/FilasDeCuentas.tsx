// Unas cuantas cuentas, cada una con su saldo. Al tocarla se abre.
import { useTranslation } from 'react-i18next';

import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';

import { useDinero } from '../../hooks/useDinero';
import { useEnFinanzas } from '../../services/contextoFinanzas';
import type { CuentaConSaldo } from '../../use-cases/lasCuentas';
import { ASPECTO_DE_CUENTA } from '../aspecto';

export function FilasDeCuentas({ cuentas }: { readonly cuentas: readonly CuentaConSaldo[] }) {
  const { t } = useTranslation();
  const { ir } = useEnFinanzas();
  const { dinero } = useDinero();
  return (
    <GrupoFilas>
      {cuentas.map(({ cuenta: { id, nombre, tipo, moneda }, saldo }) => (
        <Fila
          key={id}
          {...ASPECTO_DE_CUENTA[tipo]}
          titulo={nombre}
          detalle={t(`finanzas.tiposDeCuenta.${tipo}`)}
          valor={dinero(saldo, moneda)}
          alPulsar={() => ir({ nombre: 'cuenta', id })}
        />
      ))}
    </GrupoFilas>
  );
}
