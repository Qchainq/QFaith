// Todo lo que se sabe de un movimiento. Solo sale lo que tiene, y lo que es de otra cosa la abre.
import { useTranslation } from 'react-i18next';

import { useNombrados } from '@modules/personas/hooks/useNombrados';
import { Fila, type PropsFila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { fechaBreve, fechaLegible } from '@shared/i18n/fechas';

import { useDinero } from '../../hooks/useDinero';
import { useNombres } from '../../hooks/useNombres';
import type { Movimiento } from '../../models/finanzas';
import { vistaDe } from '../../models/vistas';
import { useEnFinanzas } from '../../services/contextoFinanzas';
import { loQueLlega } from '../../use-cases/libro';
import { categoriaDe, personasDe } from '../../use-cases/verMovimientos';
import {
  ASPECTO_DE_AHORRO,
  ASPECTO_DE_CUENTA,
  ASPECTO_DE_DAR,
  ASPECTO_DE_DEUDA,
  aspectoDeCategoria,
} from '../aspecto';

/** En qué lado está cada cuenta. */
const LLEGA = new Set<Movimiento['tipo']>(['ingreso', 'prestamo', 'retiro']);

export function DatosDelMovimiento({ movimiento }: { readonly movimiento: Movimiento }) {
  const { t, i18n } = useTranslation();
  const { finanzas, hoy, ir, afuera } = useEnFinanzas();
  const { dinero } = useDinero();
  const { deCategoria } = useNombres();
  const nombrados = useNombrados();
  const { cuentas, deudas, ahorros, fijos } = finanzas;
  const { tipo, dia, dar, moneda, interes, origen, valor } = movimiento;

  const uno = <T extends { readonly id: string }>(unos: readonly T[], id: string | null) =>
    unos.find((este) => este.id === id);
  const deuda = uno(deudas, movimiento.deudaId);
  const ahorro = uno(ahorros, movimiento.ahorroId);
  const categoria = categoriaDe(movimiento);
  const llega = loQueLlega(movimiento);
  const suOrigen =
    origen === null
      ? undefined
      : (uno(fijos, origen.fijoId)?.nombre ??
        uno(deudas, origen.fijoId)?.acreedor ??
        uno(ahorros, origen.fijoId)?.nombre);

  const deCuenta = (id: string | null, que: 'deDonde' | 'aDonde' | 'enCual'): PropsFila | null => {
    const cuenta = uno(cuentas, id);
    return cuenta === undefined
      ? null
      : {
          ...ASPECTO_DE_CUENTA[cuenta.tipo],
          titulo: cuenta.nombre,
          detalle: t(`finanzas.movimientos.uno.${que}`),
          alPulsar: () => ir({ nombre: 'cuenta', id: cuenta.id }),
        };
  };

  const filas: readonly (PropsFila | null)[] = [
    {
      icono: 'calendario',
      titulo: fechaLegible(dia, i18n.language),
      detalle: t('finanzas.movimientos.uno.dia'),
    },
    categoria === null
      ? null
      : {
          ...aspectoDeCategoria(categoria),
          titulo: deCategoria(categoria),
          detalle: t('finanzas.elegir.categoria'),
          alPulsar: () => ir({ nombre: 'movimientos', filtro: { categoria } }),
        },
    dar === null
      ? null
      : {
          ...ASPECTO_DE_DAR[dar],
          titulo: t(`finanzas.destinos.${dar}`),
          detalle: t('finanzas.movimientos.uno.paraDar'),
          alPulsar: () => ir({ nombre: 'generosidad' }),
        },
    deCuenta(
      movimiento.cuenta,
      tipo === 'ajuste' ? 'enCual' : LLEGA.has(tipo) ? 'aDonde' : 'deDonde',
    ),
    movimiento.cuentaDestino === movimiento.cuenta
      ? null
      : deCuenta(movimiento.cuentaDestino, tipo === 'retiro' ? 'deDonde' : 'aDonde'),
    deuda === undefined
      ? null
      : {
          ...ASPECTO_DE_DEUDA[deuda.tipo],
          titulo: deuda.acreedor,
          detalle: t(`finanzas.movimientos.uno.${tipo === 'gasto' ? 'conTarjeta' : 'deuda'}`),
          alPulsar: () => ir({ nombre: 'deuda', id: deuda.id }),
        },
    ahorro === undefined
      ? null
      : {
          ...ASPECTO_DE_AHORRO[ahorro.para],
          titulo: ahorro.nombre,
          detalle: t(`finanzas.movimientos.uno.${tipo === 'gasto' ? 'conAhorro' : 'ahorro'}`),
          alPulsar: () => ir({ nombre: 'ahorro', id: ahorro.id }),
        },
    llega === valor
      ? null
      : {
          icono: 'traspaso',
          titulo: t(`finanzas.movimientos.uno.${tipo === 'retiro' ? 'salieron' : 'llegaron'}`),
          valor: dinero(
            llega,
            (deuda ?? ahorro ?? uno(cuentas, movimiento.cuentaDestino))?.moneda ?? moneda,
          ),
        },
    tipo !== 'pago' || interes === 0
      ? null
      : {
          icono: 'porciento',
          titulo: t('finanzas.movimientos.uno.interes'),
          valor: dinero(interes, deuda?.moneda ?? moneda),
        },
    ...nombrados(personasDe(movimiento)).map(({ nombre, id }): PropsFila => ({
      icono: 'persona',
      titulo: nombre,
      detalle: t('finanzas.movimientos.escribir.persona'),
      alPulsar: () =>
        id === null
          ? ir({ nombre: 'movimientos', filtro: { persona: nombre } })
          : afuera({ a: 'persona', id }),
    })),
    origen === null || suOrigen === undefined
      ? null
      : {
          icono: 'repetir',
          titulo: suOrigen,
          detalle: t('finanzas.movimientos.uno.esLaVez', {
            dia: fechaBreve(origen.dia, i18n.language, hoy),
          }),
          alPulsar: () => ir(vistaDe(origen.fijoId, finanzas, origen.dia)),
        },
  ];
  return (
    <GrupoFilas>
      {filas
        .filter((fila) => fila !== null)
        .map((fila) => (
          <Fila key={`${fila.titulo} ${fila.detalle}`} detalleEnElNombre {...fila} />
        ))}
    </GrupoFilas>
  );
}
