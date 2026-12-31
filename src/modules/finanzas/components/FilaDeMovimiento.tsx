// Un movimiento en una lista: qué fue, de dónde salió y cuánto.
import { Fila } from '@shared/components/Fila';

import { useDinero } from '../hooks/useDinero';
import { useNombres } from '../hooks/useNombres';
import type { Movimiento } from '../models/finanzas';
import { useEnFinanzas } from '../services/contextoFinanzas';
import { enLasCuentas } from '../use-cases/libro';
import { aspectoDeMovimiento } from './aspecto';

const MENGUA = new Set<Movimiento['tipo']>(['gasto', 'pago']);
const SUMA = new Set<Movimiento['tipo']>(['ingreso', 'prestamo']);

export interface PropsFilaDeMovimiento {
  readonly movimiento: Movimiento;
  /** Visto desde esta cuenta: un traspaso entra en una y sale de la otra. */
  readonly enCuenta?: string;
  /** Ya escrito. Va delante del detalle, si la lista no lo dice por encima. */
  readonly dia?: string;
  /** En lugar de abrirlo sin más. */
  readonly alPulsar?: () => void;
}

export function FilaDeMovimiento({ movimiento, enCuenta, dia, alPulsar }: PropsFilaDeMovimiento) {
  const { ir } = useEnFinanzas();
  const { dinero } = useDinero();
  const { deMovimiento, queEs, deCuenta, deDeuda } = useNombres();
  const { tipo, valor, moneda, cuenta, cuentaDestino, deudaId, descripcion } = movimiento;

  const apunte = enLasCuentas(movimiento).find((uno) => uno.cuenta === enCuenta);
  const cuanto = apunte !== undefined ? apunte.cuanto : MENGUA.has(tipo) ? -valor : valor;
  const conSigno = apunte !== undefined || SUMA.has(tipo) || tipo === 'ajuste';

  const titulo = deMovimiento(movimiento);
  const deDonde = [
    deCuenta(cuenta) ?? (tipo === 'gasto' ? deDeuda(deudaId) : null),
    deCuenta(cuentaDestino),
  ].filter((una) => una !== null);
  const suyo = descripcion === '' && titulo === queEs(movimiento) ? [] : [queEs(movimiento)];
  const detalle = [...(dia === undefined ? [] : [dia]), ...suyo, deDonde.join(' → ')]
    .filter((parte) => parte !== '')
    .join(' · ');
  return (
    <Fila
      {...aspectoDeMovimiento(movimiento)}
      titulo={titulo}
      {...(detalle === '' ? {} : { detalle })}
      detalleEnElNombre
      valor={dinero(cuanto, moneda, { conSigno })}
      alPulsar={alPulsar ?? (() => ir({ nombre: 'movimiento', id: movimiento.id }))}
    />
  );
}
