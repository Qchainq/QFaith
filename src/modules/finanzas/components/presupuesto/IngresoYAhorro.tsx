// Lo que se espera recibir, lo que queda por repartir, y lo que se quería apartar.
//
// No se dice qué parte debería ir a cada cosa: eso cambia de una casa a otra.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { useTema } from '@shared/theme/ProveedorTema';

import { useDinero } from '../../hooks/useDinero';
import { useEnFinanzas } from '../../services/contextoFinanzas';
import { periodoDeMes, totalesDe } from '../../use-cases/periodo';
import type { PresupuestoDelMes } from '../../use-cases/presupuesto';
import { MedidorDeGasto } from './MedidorDeGasto';

export function IngresoYAhorro({ presupuesto }: { readonly presupuesto: PresupuestoDelMes }) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const { finanzas, libro, ir } = useEnFinanzas();
  const { dinero } = useDinero();
  const { mes, moneda, ingreso, sinAsignar, ahorro } = presupuesto;
  const { ingresos } = totalesDe(finanzas, libro, periodoDeMes(mes), moneda);

  return (
    <GrupoFilas>
      {ingreso === null ? null : (
        <Fila
          icono="entra"
          tinte="oliva"
          titulo={t('finanzas.presupuesto.ingreso.esperas')}
          valor={dinero(ingreso, moneda)}
        />
      )}
      {ingreso === null && ingresos === 0 ? null : (
        <Fila
          icono="billete"
          tinte="oliva"
          titulo={t('finanzas.presupuesto.ingreso.haEntrado')}
          valor={dinero(ingresos, moneda)}
          alPulsar={() => ir({ nombre: 'movimientos', filtro: { tipo: 'ingreso', mes } })}
        />
      )}
      {sinAsignar === null ? null : (
        <Fila
          icono="organizar"
          tinte="azul"
          titulo={t(
            `finanzas.presupuesto.ingreso.${
              sinAsignar === 0 ? 'todoRepartido' : sinAsignar > 0 ? 'porRepartir' : 'deMas'
            }`,
          )}
          detalle={t(
            `finanzas.presupuesto.ingreso.${
              sinAsignar === 0
                ? 'todoRepartidoDetalle'
                : sinAsignar > 0
                  ? 'porRepartirDetalle'
                  : 'deMasDetalle'
            }`,
          )}
          detalleEnElNombre
          {...(sinAsignar === 0 ? {} : { valor: dinero(Math.abs(sinAsignar), moneda) })}
        />
      )}
      {ahorro === null ? null : (
        <View>
          <Fila
            icono="brote"
            tinte="oliva"
            titulo={t('finanzas.lineaDeAhorro')}
            detalle={
              ahorro.apartado < 0
                ? t('finanzas.presupuesto.ahorro.tomado', {
                    valor: dinero(-ahorro.apartado, moneda),
                  })
                : t(
                    ahorro.apartado >= ahorro.presupuestado && ahorro.presupuestado > 0
                      ? 'finanzas.presupuesto.ahorro.hecho'
                      : 'finanzas.presupuesto.ahorro.llevas',
                    {
                      apartado: dinero(ahorro.apartado, moneda),
                      total: dinero(ahorro.presupuestado, moneda),
                    },
                  )
            }
            detalleEnElNombre
            alPulsar={() => ir({ nombre: 'ahorros' })}
          />
          {ahorro.presupuestado === 0 ? null : (
            <View style={{ paddingBottom: espaciado.md - 2 }}>
              <MedidorDeGasto
                parte={Math.min(1, Math.max(0, ahorro.apartado / ahorro.presupuestado))}
              />
            </View>
          )}
        </View>
      )}
    </GrupoFilas>
  );
}
