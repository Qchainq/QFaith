// Lo que se lleva en otra moneda. Aparte, porque sumarlo pediría un cambio que nadie ha dicho.
import { useTranslation } from 'react-i18next';

import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Seccion } from '@shared/components/Seccion';

import { useDinero } from '../../hooks/useDinero';
import { useEnFinanzas } from '../../services/contextoFinanzas';
import type { Resumen } from '../../use-cases/resumen';

export function OtrasMonedas({ otras }: Pick<Resumen, 'otras'>) {
  const { t } = useTranslation();
  const { ir } = useEnFinanzas();
  const { dinero } = useDinero();
  if (otras.length === 0) return null;
  return (
    <Seccion
      titulo={t('finanzas.resumen.otrasMonedas')}
      descripcion={t('finanzas.resumen.otrasMonedasExplica')}
    >
      <GrupoFilas>
        {otras.map(({ hay, mes }) => {
          const { moneda } = hay;
          const partes = (
            [
              ['ingresos', mes.ingresos],
              ['gastos', mes.gastos],
              ['ahorros', hay.ahorros],
              ['deudas', hay.deudas],
            ] as const
          )
            .filter(([, cuanto]) => cuanto !== 0)
            .map(([que, cuanto]) => `${t(`finanzas.resumen.${que}`)} ${dinero(cuanto, moneda)}`);
          return (
            <Fila
              key={moneda}
              icono="billete"
              tinte="neutro"
              titulo={hay.conCuentas ? `${t('finanzas.resumen.disponible')} · ${moneda}` : moneda}
              {...(partes.length === 0 ? {} : { detalle: partes.join(' · ') })}
              detalleEnElNombre
              {...(hay.conCuentas ? { valor: dinero(hay.disponible, moneda) } : {})}
              alPulsar={() => ir({ nombre: hay.conCuentas ? 'cuentas' : 'movimientos' })}
            />
          );
        })}
      </GrupoFilas>
    </Seccion>
  );
}
