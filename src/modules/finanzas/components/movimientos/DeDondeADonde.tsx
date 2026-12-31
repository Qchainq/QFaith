// De dónde sale y a dónde llega, según lo que sea. Y, si no van en la misma moneda, cuánto llegó.
import { useTranslation } from 'react-i18next';

import { Opciones } from '@shared/components/Opciones';
import { Texto } from '@shared/components/Texto';

import { useNombres } from '../../hooks/useNombres';
import { useEnFinanzas } from '../../services/contextoFinanzas';
import { monedaDelOtroLado, type FormularioMovimiento } from '../../use-cases/formularioMovimiento';
import { CampoDinero } from '../CampoDinero';
import { ElegirCuenta } from '../ElegirCuenta';

export interface PropsDeDondeADonde {
  readonly valores: FormularioMovimiento;
  readonly alCambiar: (cambio: Partial<FormularioMovimiento>) => void;
}

export function DeDondeADonde({ valores, alCambiar }: PropsDeDondeADonde) {
  const { t } = useTranslation();
  const { finanzas } = useEnFinanzas();
  const { tipo, cuenta, cuentaDestino, valorDestino, deudaId, ahorroId } = valores;
  const { cuentas, deudas, ahorros } = finanzas;
  const otra = monedaDelOtroLado(valores, finanzas);
  const entra = tipo === 'ingreso' || tipo === 'prestamo' || tipo === 'retiro';
  const tarjetas = deudas.filter((una) => una.tipo === 'tarjeta' || una.id === deudaId);
  const hayDonde = cuentas.length > 0 || (tipo === 'gasto' && tarjetas.length > 0);

  return (
    <>
      {tipo === 'aporte' || tipo === 'retiro' ? (
        <Opciones<string | null>
          titulo={t(`finanzas.movimientos.escribir.${tipo === 'aporte' ? 'paraQue' : 'deCual'}`)}
          opciones={ahorros
            .filter(({ id, cerrado }) => !cerrado || id === ahorroId)
            .map(({ id, nombre }) => ({ valor: id, etiqueta: nombre }))}
          valor={ahorroId}
          alElegir={(id) => alCambiar({ ahorroId: id })}
        />
      ) : null}
      {tipo === 'pago' || tipo === 'prestamo' ? (
        <Opciones<string | null>
          titulo={t(
            `finanzas.movimientos.escribir.${tipo === 'pago' ? 'queDeuda' : 'quienPresta'}`,
          )}
          opciones={deudas.map(({ id, acreedor }) => ({ valor: id, etiqueta: acreedor }))}
          valor={deudaId}
          alElegir={(id) => alCambiar({ deudaId: id })}
        />
      ) : null}
      {hayDonde ? (
        <ElegirCuenta
          titulo={t(`finanzas.movimientos.escribir.${entra ? 'aDonde' : 'deDonde'}`)}
          valor={cuenta}
          opcional={tipo !== 'traspaso'}
          {...(tipo === 'traspaso' ? { menos: cuentaDestino } : {})}
          alElegir={(una) =>
            alCambiar({
              cuenta: una?.id ?? null,
              ...(tipo === 'gasto' ? { deudaId: null } : {}),
            })
          }
          {...(tipo === 'gasto'
            ? {
                tarjetas: {
                  valor: deudaId,
                  alElegir: (tarjeta) => alCambiar({ deudaId: tarjeta.id, cuenta: null }),
                },
              }
            : {})}
        />
      ) : null}
      {tipo === 'traspaso' ? (
        <ElegirCuenta
          titulo={t('finanzas.movimientos.escribir.aDonde')}
          valor={cuentaDestino}
          menos={cuenta}
          alElegir={(una) => alCambiar({ cuentaDestino: una?.id ?? null })}
        />
      ) : null}
      {otra === null ? null : (
        <CampoDinero
          key={otra}
          etiqueta={t(
            `finanzas.movimientos.escribir.${tipo === 'retiro' ? 'cuantoSalio' : 'cuantoLlego'}`,
          )}
          valor={valorDestino}
          moneda={otra}
          alCambiar={(valor) => alCambiar({ valorDestino: valor })}
        />
      )}
      <QuePasaConElDinero valores={valores} />
    </>
  );
}

/**
 * Apartar puede mover el dinero de sitio o dejarlo donde está. Se dice, porque es lo que cambia
 * los saldos.
 */
function QuePasaConElDinero({ valores }: { readonly valores: FormularioMovimiento }) {
  const { t } = useTranslation();
  const { finanzas } = useEnFinanzas();
  const { deCuenta } = useNombres();
  const { tipo, cuenta, ahorroId } = valores;
  const ahorro = finanzas.ahorros.find(({ id }) => id === ahorroId);
  if ((tipo !== 'aporte' && tipo !== 'retiro') || ahorro === undefined) return null;
  const suya = deCuenta(ahorro.cuenta);
  const elegida = deCuenta(cuenta);
  if (suya === null && elegida === null) return null;
  const texto =
    ahorro.cuenta === cuenta
      ? t(`finanzas.movimientos.escribir.${tipo}EnSuSitio`, { cuenta: suya })
      : tipo === 'aporte'
        ? t('finanzas.movimientos.escribir.pasaDe', {
            de: elegida ?? t('finanzas.movimientos.escribir.fueraDeTusCuentas'),
            a: suya ?? t('finanzas.movimientos.escribir.fueraDeTusCuentas'),
          })
        : t('finanzas.movimientos.escribir.pasaDe', {
            de: suya ?? t('finanzas.movimientos.escribir.fueraDeTusCuentas'),
            a: elegida ?? t('finanzas.movimientos.escribir.fueraDeTusCuentas'),
          });
  return (
    <Texto nivel="nota" tono="secundario">
      {texto}
    </Texto>
  );
}
