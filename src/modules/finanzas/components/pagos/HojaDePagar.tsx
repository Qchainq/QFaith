// Decir que algo se pagó, se recibió o se apartó: cuánto, qué día y de qué cuenta.
//
// Es lo que crea el movimiento, unido a su vez. Lo que ya se sabe viene puesto: si el arriendo es
// siempre lo mismo y sale siempre de la misma cuenta, basta con tocar el botón.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { CampoFecha } from '@shared/components/CampoFecha';
import { HojaInferior } from '@shared/components/HojaInferior';
import { Texto } from '@shared/components/Texto';
import { useIntento } from '@shared/errores/fallos';

import { useDiaDicho } from '../../hooks/useDiaDicho';
import { useDinero } from '../../hooks/useDinero';
import { usePagarVez } from '../../hooks/useFinanzas';
import { useEnFinanzas } from '../../services/contextoFinanzas';
import { saldoDe } from '../../use-cases/comoVaLaDeuda';
import { interesDe } from '../../use-cases/interes';
import { noVale } from '../../use-cases/noVale';
import type { ComoSePago, Vez } from '../../use-cases/pagos';
import { CampoDinero } from '../CampoDinero';
import { ElegirCuenta } from '../ElegirCuenta';

export interface PropsHojaDePagar {
  readonly vez: Vez;
  readonly alCerrar: () => void;
}

interface LoEscrito {
  /** En la moneda de lo que se paga. */
  readonly valor: number | null;
  /** Lo que salió de la cuenta, si es de otra moneda. */
  readonly enLaCuenta: number | null;
  readonly dia: string;
  readonly cuenta: string | null;
  /** `null` mientras valga lo que se calcula. */
  readonly interes: number | null;
}

export function HojaDePagar({ vez, alCerrar }: PropsHojaDePagar) {
  const { t } = useTranslation();
  const { finanzas, libro, hoy } = useEnFinanzas();
  const { aLaVista } = useDinero();
  const { enFrase: dicho } = useDiaDicho();
  const pagar = usePagarVez();
  const { compromiso } = vez;
  const { de, id, moneda, varia } = compromiso;

  const [lo, setLo] = useState<LoEscrito>(() => ({
    // De lo que cambia no se da por buena la cifra de otras veces: se dice cuánto suele ser.
    valor: varia ? null : vez.valor,
    enLaCuenta: null,
    dia: hoy,
    cuenta: compromiso.cuenta,
    interes: null,
  }));
  const cambiar = (cambio: Partial<LoEscrito>): void => setLo((antes) => ({ ...antes, ...cambio }));
  const { error, enMarcha, intentar } = useIntento(lo);

  const deuda = de === 'cuota' ? finanzas.deudas.find((una) => una.id === id) : undefined;
  const calculado =
    deuda === undefined ? 0 : interesDe(deuda, saldoDe(libro, deuda), lo.valor ?? 0);
  const interes = Math.min(lo.interes ?? calculado, lo.valor ?? 0);

  // De la misma cuenta en la que se guarda, no se mueve nada: se reserva.
  const guardaEn = finanzas.ahorros.find((uno) => uno.id === id)?.cuenta ?? null;
  const soloReserva = de === 'aporte' && guardaEn !== null && lo.cuenta === guardaEn;
  const cuenta = finanzas.cuentas.find((una) => una.id === lo.cuenta);
  const enOtra = cuenta !== undefined && cuenta.moneda !== moneda;

  const apuntar = () =>
    intentar(async () => {
      if (lo.valor === null || lo.valor === 0) noVale('finanzas.pagos.errores.sinCuanto');
      if (enOtra && (lo.enLaCuenta === null || lo.enLaCuenta === 0)) {
        noVale('finanzas.pagos.errores.sinCuantoSalio');
      }
      const comun = { dia: lo.dia, cuenta: lo.cuenta, interes };
      const como: ComoSePago =
        enOtra && lo.enLaCuenta !== null
          ? {
              ...comun,
              valor: lo.enLaCuenta,
              moneda: cuenta.moneda,
              // A la deuda y al ahorro llega lo suyo, en su moneda.
              valorDestino: de === 'cuota' || de === 'aporte' ? lo.valor : null,
            }
          : { ...comun, valor: lo.valor };
      await pagar.mutateAsync({ vez, como, ahorros: finanzas.ahorros });
      alCerrar();
    }, 'errores.guardar');

  return (
    <HojaInferior
      titulo={compromiso.nombre}
      alCerrar={() => {
        if (!enMarcha) alCerrar();
      }}
      bajoElTitulo={
        <Texto nivel="nota" tono="secundario" style={{ textAlign: 'center' }}>
          {t(
            `finanzas.pagos.pagar.cual.${vez.estado === 'vencida' ? 'vencida' : 'pendiente'}.${de}`,
            { dia: dicho(vez.dia) },
          )}
        </Texto>
      }
    >
      <CampoDinero
        etiqueta={t(`finanzas.pagos.pagar.cuanto.${de}`)}
        valor={lo.valor}
        moneda={moneda}
        {...(varia && vez.valor !== null
          ? {
              ayuda: t('finanzas.pagos.pagar.sueleSer', { valor: aLaVista(vez.valor, moneda) }),
            }
          : {})}
        alCambiar={(valor) => cambiar({ valor })}
      />
      {varia && vez.valor !== null && lo.valor === null ? (
        <Boton
          variante="texto"
          compacto
          etiqueta={t('finanzas.pagos.pagar.loDeSiempre', {
            valor: aLaVista(vez.valor, moneda),
          })}
          onPress={() => cambiar({ valor: vez.valor })}
        />
      ) : null}
      {deuda === undefined ? null : (
        <CampoDinero
          etiqueta={t('finanzas.pagos.pagar.interes')}
          valor={interes === 0 && lo.interes === null ? null : interes}
          moneda={moneda}
          opcional
          ayuda={t(
            deuda.tasa === null
              ? 'finanzas.pagos.pagar.interesSinTasa'
              : 'finanzas.pagos.pagar.interesCalculado',
          )}
          alCambiar={(cuanto) => cambiar({ interes: cuanto ?? 0 })}
        />
      )}
      <ElegirCuenta
        titulo={t(`finanzas.pagos.pagar.cuenta.${de}`)}
        valor={lo.cuenta}
        opcional
        alElegir={(elegida) => cambiar({ cuenta: elegida?.id ?? null, enLaCuenta: null })}
      />
      {soloReserva ? (
        <Texto nivel="nota" tono="secundario">
          {t('finanzas.pagos.pagar.soloReserva')}
        </Texto>
      ) : null}
      {enOtra ? (
        <CampoDinero
          key={cuenta.moneda}
          etiqueta={t(
            de === 'ingreso'
              ? 'finanzas.pagos.pagar.cuantoLlego'
              : 'finanzas.pagos.pagar.cuantoSalio',
            { cuenta: cuenta.nombre },
          )}
          valor={lo.enLaCuenta}
          moneda={cuenta.moneda}
          alCambiar={(enLaCuenta) => cambiar({ enLaCuenta })}
        />
      ) : null}
      <CampoFecha
        etiqueta={t(`finanzas.pagos.pagar.dia.${de}`)}
        valor={lo.dia}
        cuando="pasado"
        obligatoria
        alCambiar={(dia) => cambiar({ dia })}
      />
      {error === null ? null : <Aviso clase="error" texto={t(error)} />}
      <Boton
        icono="hecho"
        etiqueta={t(`finanzas.pagos.pagar.apuntar.${de}`)}
        cargando={enMarcha}
        onPress={() => void apuntar()}
      />
    </HojaInferior>
  );
}
