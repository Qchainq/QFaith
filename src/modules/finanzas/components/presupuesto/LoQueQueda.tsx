// Lo primero que se quiere saber: cuánto se puede gastar todavía.
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { diasEntre } from '@modules/agenda/models/repeticion';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { escrituraDelCalendario } from '@shared/i18n/calendario';
import { enumerar } from '@shared/i18n/enumerar';
import { useTema } from '@shared/theme/ProveedorTema';

import { useDinero } from '../../hooks/useDinero';
import { useEnFinanzas } from '../../services/contextoFinanzas';
import { mesDeClave, periodoDeMes, totalesDe } from '../../use-cases/periodo';
import type { PresupuestoDelMes } from '../../use-cases/presupuesto';
import { Cifra } from '../Cifra';
import { MedidorDeGasto } from './MedidorDeGasto';

export function LoQueQueda({ presupuesto }: { readonly presupuesto: PresupuestoDelMes }) {
  const { t, i18n } = useTranslation();
  const { espaciado } = useTema();
  const { finanzas, libro, monedas, hoy } = useEnFinanzas();
  const { dinero } = useDinero();
  const { mes, moneda, presupuestado, gastado, queda, conLoAhorrado, deCual, esDeEsteMes } =
    presupuesto;
  const { mes: escribirMes } = useMemo(
    () => escrituraDelCalendario(i18n.language),
    [i18n.language],
  );

  const esteMes = hoy.slice(0, 7);
  const cuando = mes === esteMes ? 'ahora' : mes < esteMes ? 'paso' : 'porVenir';
  // Con solo la línea de ahorro no hay nada previsto para gastar, y nada de lo que pasarse.
  const sinPrever = presupuestado === 0;
  const deMas = queda < 0;
  // Lo de otra moneda no se suma. Callarlo haría creer que no se gastó.
  const otras = useMemo(
    () =>
      monedas.filter(
        (una) =>
          una !== moneda && totalesDe(finanzas, libro, periodoDeMes(mes), una).delMes.size > 0,
      ),
    [finanzas, libro, monedas, moneda, mes],
  );
  // Con hoy incluido: lo de hoy también está por gastar.
  const dias = diasEntre(hoy, periodoDeMes(mes).hasta) + 1;
  return (
    <Superficie separacion="sm">
      {/* Se oye seguido: la cifra sin lo que es no dice nada. */}
      <View accessible style={{ gap: espaciado.xs }}>
        <Texto nivel="nota" tono="secundario">
          {sinPrever
            ? t('finanzas.presupuesto.meses.loGastado')
            : t(`finanzas.presupuesto.${deMas ? 'deMas' : 'queda'}.${cuando}`)}
        </Texto>
        <Cifra
          valor={sinPrever ? gastado : Math.abs(queda)}
          moneda={moneda}
          nivel="tituloPrincipal"
          serif
        />
      </View>
      {sinPrever ? null : (
        <>
          <MedidorDeGasto parte={gastado / presupuestado} alta />
          <Texto nivel="nota" tono="secundario">
            {t('finanzas.presupuesto.llevas', {
              gastado: dinero(gastado, moneda),
              total: dinero(presupuestado, moneda),
            })}
          </Texto>
        </>
      )}
      {cuando === 'ahora' && queda > 0 ? (
        <Texto nivel="nota" tono="secundario">
          {t('finanzas.presupuesto.alDia', {
            count: dias,
            valor: dinero(Math.floor(queda / dias), moneda),
          })}
        </Texto>
      ) : null}
      {conLoAhorrado === 0 ? null : (
        <Texto nivel="nota" tono="secundario">
          {t('finanzas.presupuesto.conLoAhorrado', { valor: dinero(conLoAhorrado, moneda) })}
        </Texto>
      )}
      {otras.length === 0 ? null : (
        <Texto nivel="nota" tono="secundario">
          {t('finanzas.presupuesto.aparte', { moneda, otras: enumerar(otras, i18n.language) })}
        </Texto>
      )}
      {esDeEsteMes ? null : (
        <Texto nivel="pie" tono="secundario">
          {t('finanzas.presupuesto.elDeOtroMes', { mes: escribirMes(mesDeClave(deCual.mes)) })}
        </Texto>
      )}
    </Superficie>
  );
}
