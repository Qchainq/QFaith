// Sacar los movimientos a un archivo, en la carpeta que elija la persona.
//
// Es de las pocas veces que algo de aquí sale sin cifrar. Se pide que se identifique, como al llevarse
// la copia de todo: un teléfono abierto encima de una mesa no puede bastar.
import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { ErrorApp } from '@shared/errores/erroresApp';
import { categoriaDeGasto } from '../use-cases/periodo';
import { pedirDesbloqueoBiometrico } from '@shared/services/keys/almacenSeguro';
import {
  guardarEnCarpeta,
  type ResultadoGuardar,
  type SelectorDeCarpeta,
} from '@shared/services/storage/guardarEnCarpeta';

import type { Movimiento } from '../models/finanzas';
import { useEnFinanzas } from '../services/contextoFinanzas';
import { csvDeMovimientos, formaDelCsv, type NombresDelCsv } from '../use-cases/csv';
import { useNombres } from './useNombres';

export interface QueSeExporta {
  readonly movimientos: readonly Movimiento[];
  /** Ya traducido: «Agosto de 2026». Va en el nombre del archivo. */
  readonly deCuando: string;
}

export function useExportarMovimientos(selector: SelectorDeCarpeta) {
  const { t, i18n } = useTranslation();
  const { finanzas, libro } = useEnFinanzas();
  const { deCategoria, deCuenta, deDeuda, deAhorro } = useNombres();

  const nombres: NombresDelCsv = {
    deColumna: (columna) => t(`finanzas.informes.exportar.columnas.${columna}`),
    deTipo: (tipo) => t(`finanzas.tipos.${tipo}`),
    deCategoria: (movimiento) =>
      movimiento.tipo === 'gasto'
        ? deCategoria(categoriaDeGasto(movimiento))
        : movimiento.tipo === 'ingreso'
          ? deCategoria(movimiento.categoria ?? 'otrosIngresos')
          : null,
    deCuenta,
    deDeuda,
    deAhorro,
    deDestino: ({ dar }) => (dar === null ? null : t(`finanzas.destinos.${dar}`)),
  };

  return useMutation<ResultadoGuardar, Error, QueSeExporta>({
    mutationFn: async ({ movimientos, deCuando }) => {
      if (!(await pedirDesbloqueoBiometrico(t('finanzas.informes.exportar.motivo')))) {
        throw new ErrorApp({
          codigo: 'NO_IDENTIFICADO',
          categoria: 'permisos',
          claveMensaje: 'seguridad.noIdentificado',
          puedeReintentarse: true,
        });
      }
      const nombre = t('finanzas.informes.exportar.archivo', { cuando: deCuando });
      return guardarEnCarpeta({
        selector,
        nombre: (intento) => `${nombre}${intento === 1 ? '' : ` (${intento})`}.csv`,
        contenido: csvDeMovimientos(movimientos, {
          finanzas,
          libro,
          nombres,
          forma: formaDelCsv(finanzas.ajustes.moneda, i18n.language),
        }),
        tipo: 'text/csv',
      });
    },
    // Repetirlo volvería a abrir el selector sin que nadie lo pidiera.
    retry: false,
    gcTime: 0,
  });
}
