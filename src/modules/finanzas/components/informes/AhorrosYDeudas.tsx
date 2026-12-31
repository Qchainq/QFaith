// Cómo han ido lo apartado y lo que se debe. Dos dibujos y no uno: son cosas distintas, y juntas en
// el mismo se compararía una con otra.
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { escrituraDelCalendario } from '@shared/i18n/calendario';
import type { Moneda } from '@shared/i18n/dinero';

import { useDinero } from '../../hooks/useDinero';
import { useEnFinanzas } from '../../services/contextoFinanzas';
import { evolucion, ultimoALaVista, type LoQueHabia } from '../../use-cases/informes';
import { mesDeClave } from '../../use-cases/periodo';
import { Cifra } from '../Cifra';
import { ColumnasPorMes } from './ColumnasPorMes';

export interface PropsAhorrosYDeudas {
  readonly mes: string;
  readonly moneda: Moneda;
  /** Lo que se apartó ese mes, menos lo que se volvió a tomar. */
  readonly apartado: number;
  readonly alElegir: (mes: string) => void;
}

export function AhorrosYDeudas({ mes, moneda, apartado, alElegir }: PropsAhorrosYDeudas) {
  const { t } = useTranslation();
  const { finanzas, libro, hoy, ir } = useEnFinanzas();
  const { dinero } = useDinero();
  const meses = useMemo(
    () => evolucion(finanzas, libro, ultimoALaVista(mes, hoy), hoy, moneda),
    [finanzas, libro, mes, hoy, moneda],
  );
  const cual = meses.findIndex((uno) => uno.mes === mes);
  const esteMes = meses[cual];
  const antes = meses[cual - 1];
  const debia = antes?.deudas ?? null;
  const debe = esteMes?.deudas ?? null;
  const cambio = debia === null || debe === null ? 0 : debe - debia;

  return (
    <>
      <UnaDeLasDos
        que="ahorros"
        {...{ mes, moneda, meses, alElegir }}
        alVer={() => ir({ nombre: 'ahorros' })}
        frase={
          apartado === 0
            ? null
            : t(`finanzas.informes.ahorros.${apartado > 0 ? 'apartaste' : 'tomaste'}`, {
                valor: dinero(Math.abs(apartado), moneda),
              })
        }
      />
      <UnaDeLasDos
        que="deudas"
        {...{ mes, moneda, meses, alElegir }}
        alVer={() => ir({ nombre: 'deudas' })}
        frase={
          cambio === 0
            ? null
            : t(`finanzas.informes.deudas.${cambio < 0 ? 'bajaron' : 'subieron'}`, {
                valor: dinero(Math.abs(cambio), moneda),
              })
        }
      />
    </>
  );
}

function UnaDeLasDos({
  que,
  mes,
  moneda,
  meses,
  frase,
  alElegir,
  alVer,
}: {
  readonly que: 'ahorros' | 'deudas';
  readonly mes: string;
  readonly moneda: Moneda;
  readonly meses: readonly LoQueHabia[];
  readonly frase: string | null;
  readonly alElegir: (mes: string) => void;
  readonly alVer: () => void;
}) {
  const { t, i18n } = useTranslation();
  const { dinero } = useDinero();
  const { mes: escribir } = useMemo(() => escrituraDelCalendario(i18n.language), [i18n.language]);
  const conocidos = meses.filter((uno) => uno[que] !== null);
  if (conocidos.length === 0) return null;
  const ahora = meses.find((uno) => uno.mes === mes)?.[que] ?? null;
  return (
    <Seccion
      titulo={t(`finanzas.informes.${que}.titulo`)}
      accion={{
        etiqueta: t('finanzas.informes.ver'),
        nombre: t(`finanzas.informes.${que}.ver`),
        alPulsar: alVer,
      }}
    >
      <Superficie separacion="sm">
        {ahora === null ? (
          <Texto tono="secundario">{t(`finanzas.informes.${que}.sinSaber`)}</Texto>
        ) : (
          <Cifra valor={ahora} moneda={moneda} nivel="tituloSecundario" serif />
        )}
        {frase === null ? null : (
          <Texto nivel="nota" tono="secundario">
            {frase}
          </Texto>
        )}
        {conocidos.length < 2 ? null : (
          <ColumnasPorMes
            series={[
              {
                nombre: t(`finanzas.informes.${que}.titulo`),
                tinte: que === 'ahorros' ? 'oliva' : 'marino',
              },
            ]}
            meses={meses.map((uno) => {
              const cuanto = uno[que];
              const nombre = escribir(mesDeClave(uno.mes));
              return {
                mes: uno.mes,
                valores: [cuanto],
                paraOir:
                  cuanto === null
                    ? t('finanzas.informes.mesSinSaber', { mes: nombre })
                    : `${nombre}: ${dinero(cuanto, moneda)}`,
              };
            })}
            moneda={moneda}
            elegido={mes}
            alElegir={alElegir}
          />
        )}
      </Superficie>
    </Seccion>
  );
}
