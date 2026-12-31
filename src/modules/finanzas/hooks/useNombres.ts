// Cómo se llama cada cosa: las categorías, también las propias, y un movimiento en una lista.
import { useTranslation } from 'react-i18next';

import {
  CATEGORIAS_DE_GASTO,
  CATEGORIAS_DE_INGRESO,
  esCategoriaDeSerie,
} from '@shared/services/contenido/finanzas';

import { LINEA_DE_AHORRO, type Movimiento } from '../models/finanzas';
import { useEnFinanzas } from '../services/contextoFinanzas';
import { categoriaDeGasto } from '../use-cases/periodo';

export function useNombres() {
  const { t } = useTranslation();
  const { finanzas } = useEnFinanzas();
  const { ajustes, cuentas, deudas, ahorros } = finanzas;

  const deCategoria = (categoria: string): string => {
    if (esCategoriaDeSerie(categoria)) return t(`finanzas.categorias.${categoria}`);
    if (categoria === LINEA_DE_AHORRO) return t('finanzas.lineaDeAhorro');
    return (
      ajustes.categorias.find(({ id }) => id === categoria)?.nombre ?? t('finanzas.categorias.tuya')
    );
  };
  const deCuenta = (id: string | null): string | null =>
    cuentas.find((una) => una.id === id)?.nombre ?? null;
  const deDeuda = (id: string | null): string | null =>
    deudas.find((una) => una.id === id)?.acreedor ?? null;
  const deAhorro = (id: string | null): string | null =>
    ahorros.find((uno) => uno.id === id)?.nombre ?? null;

  /** Lo que es, sin lo que se escribiera: «Alimentación», «Pago de una deuda». */
  const queEs = (movimiento: Movimiento): string => {
    const { tipo, dar, categoria } = movimiento;
    if (tipo === 'gasto') {
      return dar === null
        ? deCategoria(categoriaDeGasto(movimiento))
        : t(`finanzas.destinos.${dar}`);
    }
    if (tipo === 'ingreso') return deCategoria(categoria ?? 'otrosIngresos');
    return t(`finanzas.tipos.${tipo}`);
  };

  return {
    deCategoria,
    deCuenta,
    deDeuda,
    deAhorro,
    queEs,
    /** Con lo que se le reconoce en una lista. */
    deMovimiento: (movimiento: Movimiento): string =>
      movimiento.descripcion ||
      (movimiento.tipo === 'aporte' || movimiento.tipo === 'retiro'
        ? deAhorro(movimiento.ahorroId)
        : movimiento.tipo === 'pago' || movimiento.tipo === 'prestamo'
          ? deDeuda(movimiento.deudaId)
          : null) ||
      queEs(movimiento),
    /** Las que se ofrecen al elegir: las de serie que no se han escondido, y las suyas. */
    categoriasDe: (de: 'ingreso' | 'gasto'): readonly string[] => [
      ...(de === 'ingreso' ? CATEGORIAS_DE_INGRESO : CATEGORIAS_DE_GASTO).filter(
        (una) => !ajustes.escondidas.includes(una),
      ),
      ...ajustes.categorias.filter((una) => una.de === de && !una.retirada).map(({ id }) => id),
    ],
  };
}
