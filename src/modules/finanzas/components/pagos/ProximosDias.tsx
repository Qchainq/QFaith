// Los próximos treinta días: cuánto suman, lo que pasó su día sin que conste, lo que viene y lo que
// llega.
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { moverDia } from '@shared/i18n/calendario';

import { useDiaDicho } from '../../hooks/useDiaDicho';
import { useDinero } from '../../hooks/useDinero';
import { useEnFinanzas } from '../../services/contextoFinanzas';
import { loQueHayHoy } from '../../use-cases/libro';
import { DIAS_POR_DELANTE, porPagar, vecesEntre, type Vez } from '../../use-cases/pagos';
import { porMoneda } from '../../use-cases/porMoneda';
import { FilaDeMovimiento } from '../FilaDeMovimiento';
import { CifrasPorMoneda } from './CifrasPorMoneda';
import { FilaDeVez } from './FilaDeVez';

export interface PropsProximosDias {
  readonly alPagar: (vez: Vez) => void;
  readonly alPasar: (veces: readonly Vez[]) => void;
}

/** Los ya pagados que se ven: son para comprobarlo, no para repasarlos todos. */
const PAGADOS_A_LA_VISTA = 5;

const deLasVeces = (veces: readonly Vez[]) =>
  veces.map(({ valor, compromiso: { moneda } }) => ({ valor, moneda }));

export function ProximosDias({ alPagar, alPasar }: PropsProximosDias) {
  const { t } = useTranslation();
  const { finanzas, libro, hoy, ir } = useEnFinanzas();
  const { dinero } = useDinero();
  const { suelto: dicho } = useDiaDicho();
  const suya = finanzas.ajustes.moneda;

  const { vencidas, pendientes, entran } = useMemo(
    () => ({
      ...porPagar(finanzas, libro, hoy),
      entran: vecesEntre(finanzas, libro, {
        desde: moverDia(hoy, -DIAS_POR_DELANTE),
        hasta: moverDia(hoy, DIAS_POR_DELANTE),
        hoy,
      }).filter(
        ({ compromiso, estado }) =>
          compromiso.de === 'ingreso' && (estado === 'vencida' || estado === 'pendiente'),
      ),
    }),
    [finanzas, libro, hoy],
  );
  const sumas = porMoneda(deLasVeces(pendientes), suya);
  const sinValor = pendientes.filter(({ valor }) => valor === null).length;
  const { conCuentas, disponible } = loQueHayHoy(finanzas, libro, suya);
  const pagados = finanzas.movimientos.filter(
    ({ origen, dia, tipo }) =>
      origen !== null && tipo !== 'ingreso' && dia >= moverDia(hoy, -DIAS_POR_DELANTE),
  );

  return (
    <>
      <Superficie relleno="lg" separacion="sm">
        <Texto nivel="nota" tono="secundario">
          {t('finanzas.pagos.proximos.enTreinta', { dias: DIAS_POR_DELANTE })}
        </Texto>
        {sumas.length === 0 ? (
          <Texto nivel="subtitulo" serif>
            {t('finanzas.pagos.proximos.nada')}
          </Texto>
        ) : (
          <CifrasPorMoneda sumas={sumas} />
        )}
        {sinValor === 0 ? null : (
          <Texto nivel="nota" tono="secundario">
            {t('finanzas.pagos.proximos.sinValor', { count: sinValor })}
          </Texto>
        )}
        {conCuentas && sumas.length > 0 ? (
          <Texto nivel="nota" tono="secundario">
            {t('finanzas.pagos.proximos.disponible', { valor: dinero(disponible, suya) })}
          </Texto>
        ) : null}
      </Superficie>

      {vencidas.length === 0 ? null : (
        <Seccion
          titulo={t('finanzas.pagos.proximos.deAntes')}
          descripcion={t('finanzas.pagos.proximos.deAntesDetalle')}
          accion={{
            etiqueta: t('finanzas.pagos.pasadas.accion'),
            alPulsar: () => alPasar(vencidas),
          }}
        >
          <LasVeces veces={vencidas} alPagar={alPagar} />
        </Seccion>
      )}

      {pendientes.length === 0 ? null : (
        <Seccion titulo={t('finanzas.pagos.proximos.loQueViene')}>
          <LasVeces veces={pendientes} alPagar={alPagar} />
        </Seccion>
      )}

      {entran.length === 0 ? null : (
        <Seccion
          titulo={t('finanzas.pagos.proximos.loQueLlega')}
          descripcion={t('finanzas.pagos.proximos.loQueLlegaDetalle')}
        >
          <LasVeces veces={entran} alPagar={alPagar} />
        </Seccion>
      )}

      {pagados.length === 0 ? null : (
        <Seccion titulo={t('finanzas.pagos.proximos.yaPagado')}>
          <GrupoFilas>
            {pagados.slice(0, PAGADOS_A_LA_VISTA).map((uno) => (
              <FilaDeMovimiento key={uno.id} movimiento={uno} dia={dicho(uno.dia)} />
            ))}
            {pagados.length <= PAGADOS_A_LA_VISTA ? null : (
              <Fila
                titulo={t('finanzas.pagos.proximos.verMovimientos')}
                alPulsar={() => ir({ nombre: 'movimientos' })}
              />
            )}
          </GrupoFilas>
        </Seccion>
      )}
    </>
  );
}

function LasVeces({
  veces,
  alPagar,
}: {
  readonly veces: readonly Vez[];
  readonly alPagar: (vez: Vez) => void;
}) {
  return (
    <GrupoFilas>
      {veces.map((vez) => (
        <FilaDeVez key={`${vez.compromiso.id} ${vez.dia}`} vez={vez} alPagar={() => alPagar(vez)} />
      ))}
    </GrupoFilas>
  );
}
