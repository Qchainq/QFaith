// Puente entre la pantalla de exportación y sus casos de uso.
//
// Prepararla y guardarla son mutaciones y no consultas a propósito: generar la copia es algo que la
// persona **pide**, no algo que ocurra por abrir la pantalla. Como consulta,
// React Query la generaría sola al montar y al recuperar el foco, y tendría
// toda la vida espiritual de alguien descifrada en su caché sin que nadie la
// hubiera pedido.
//
// Y con `gcTime: 0`: por defecto, React Query conserva el resultado cinco
// minutos después de salir de la pantalla. Aquí el resultado es todo, en claro.
import { useMutation, useQuery } from '@tanstack/react-query';

import { useRepositorioArchivos } from '@modules/archivos/hooks/useArchivos';
import { leerCuentaGuardada } from '@modules/perfil/use-cases/cuentaGuardada';
import { useSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import { ErrorApp } from '@shared/errores/erroresApp';
import { pedirDesbloqueoBiometrico } from '@shared/services/keys/almacenSeguro';
import { claveDeDominio } from '@shared/services/keys/servicioClaves';
import type { SelectorDeCarpeta } from '@shared/services/storage/guardarEnCarpeta';
import { hastaDesbloquear } from '@shared/state/hastaDesbloquear';
import { useEstadoSincronizacion } from '@shared/state/estadoSincronizacion';

import type { Exportacion } from '../models/exportacion';
import type { LoQueVa } from '../models/loQueTeLlevas';
import { contarContenido } from '../use-cases/contarContenido';
import { exportarContenido } from '../use-cases/exportarContenido';
import { guardarCopia, type CopiaGuardada } from '../use-cases/guardarCopia';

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

/** Cuánto hay de cada cosa. Esto sí es una consulta: son números, y no abre nada. */
export function useLoQueHay(): readonly LoQueVa[] | undefined {
  const { almacen, usuarioId } = useSincronizacion();
  return useQuery({
    queryKey: ['exportacion', usuarioId, 'loQueHay'],
    queryFn: () => contarContenido(almacen),
    // Se escribe desde diez módulos: se cuenta cada vez que se abre.
    staleTime: 0,
  }).data;
}

export function useGuardarCopia(selector: SelectorDeCarpeta) {
  const archivos = useRepositorioArchivos();

  return useMutation<CopiaGuardada, Error, Exportacion>({
    mutationFn: (exportacion) =>
      guardarCopia(
        {
          selector,
          abrirArchivo: async (id) => {
            // Elegir la carpeta lleva fuera, y la aplicación se ha podido bloquear.
            await hastaDesbloquear();
            return archivos.abrir(id, { enPapelera: true });
          },
        },
        exportacion,
      ),
    // Reintentar solo volvería a abrir el selector sin que nadie lo pidiera.
    retry: false,
    gcTime: 0,
  });
}
