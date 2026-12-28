// Puente entre la pantalla de exportación y sus casos de uso.
//
// Son mutaciones y no consultas a propósito: generar la copia es algo que la
// persona **pide**, no algo que ocurra por abrir la pantalla. Como consulta,
// React Query la generaría sola al montar y al recuperar el foco, y tendría
// toda la vida espiritual de alguien descifrada en su caché sin que nadie la
// hubiera pedido.
//
// Y con `gcTime: 0`: por defecto, React Query conserva el resultado cinco
// minutos después de salir de la pantalla. Aquí el resultado es todo, en claro.
import { useMutation } from '@tanstack/react-query';

import { leerCuentaGuardada } from '@modules/perfil/use-cases/cuentaGuardada';
import { useSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import { ErrorApp } from '@shared/errores/erroresApp';
import { pedirDesbloqueoBiometrico } from '@shared/services/keys/almacenSeguro';
import { claveDeDominio } from '@shared/services/keys/servicioClaves';
import {
  guardarEnCarpeta,
  type ResultadoGuardar,
  type SelectorDeCarpeta,
} from '@shared/services/storage/guardarEnCarpeta';
import { useEstadoSincronizacion } from '@shared/state/estadoSincronizacion';

import { nombreDeArchivo, type Exportacion } from '../models/exportacion';
import { comoTexto, exportarContenido } from '../use-cases/exportarContenido';

export interface CopiaPreparada {
  readonly exportacion: Exportacion;
  /**
   * Si antes de prepararla se había podido preguntar al servidor.
   *
   * La copia sale de lo que hay en este teléfono. Sin haber sincronizado,
   * puede faltar lo que se escribió en otro.
   */
  readonly comprobada: boolean;
}

/** `motivo`, ya traducido: lo enseña el sistema al pedir que se identifique. */
export function useExportarContenido(motivo: string) {
  const { almacen, usuarioId } = useSincronizacion();

  return useMutation<CopiaPreparada>({
    mutationFn: async () => {
      // Un teléfono abierto encima de una mesa no puede bastar para llevárselo
      // todo, y menos lo que está en el Arca.
      if (!(await pedirDesbloqueoBiometrico(motivo))) {
        throw new ErrorApp({
          codigo: 'NO_IDENTIFICADO',
          categoria: 'permisos',
          claveMensaje: 'seguridad.noIdentificado',
          puedeReintentarse: true,
        });
      }
      const { ultimaCorrecta, fase } = useEstadoSincronizacion.getState();
      return {
        comprobada: ultimaCorrecta !== null && fase !== 'error',
        exportacion: await exportarContenido({
          almacen,
          usuarioId,
          claveDeDominio,
          cuenta: await leerCuentaGuardada(usuarioId),
        }),
      };
    },
    // Sin reintento automático: si falló por un campo prohibido, repetirlo
    // fallaría igual, y volver a descifrarlo todo cuesta.
    retry: false,
    gcTime: 0,
  });
}

export function useGuardarCopia(selector: SelectorDeCarpeta) {
  return useMutation<ResultadoGuardar, Error, Exportacion>({
    mutationFn: (exportacion) =>
      guardarEnCarpeta({
        selector,
        nombre: (intento) => nombreDeArchivo(exportacion.generadaEn, intento),
        contenido: comoTexto(exportacion),
      }),
    // Reintentar solo volvería a abrir el selector sin que nadie lo pidiera.
    retry: false,
    gcTime: 0,
  });
}
