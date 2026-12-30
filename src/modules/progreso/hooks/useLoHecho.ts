import { useQuery } from '@tanstack/react-query';
import { useCallback, useMemo } from 'react';

import { useSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import { cargaFallida, type CargaFallida } from '@shared/errores/fallos';
import { diaDe } from '@shared/i18n/fechas';
import { useAlVolverAVerse } from '@shared/navigation/alVolverAVerse';
import { claveDeDominio } from '@shared/services/keys/servicioClaves';

import {
  contar,
  desdeCuando,
  diasConAlgo,
  entreDias,
  type CosaHecha,
  type Cuenta,
  type Periodo,
} from '../models/progreso';
import { crearRepositorioProgreso } from '../repositories/repositorioProgreso';
import { useTodoLoHecho } from './useTodoLoHecho';

export interface CuentaConNombre extends Cuenta {
  /** Cómo se llama lo último, si se puede decir. */
  readonly nombre: string | null;
}

export interface LoHecho {
  /** `undefined` mientras no se sepa, igual que los días. */
  readonly cuentas: readonly CuentaConNombre[] | undefined;
  readonly dias: ReadonlySet<string> | undefined;
  readonly sinCargar: CargaFallida | null;
}

/**
 * Lo que se ha hecho en un periodo.
 *
 * Sale de lo que se escribe en casi todos los módulos, y ninguno sabe que se cuenta: por
 * eso se vuelve a contar cada vez que la pantalla está delante otra vez.
 */
export function useLoHecho(periodo: Periodo, ahora: Date): LoHecho {
  const { almacen, usuarioId } = useSincronizacion();
  const repositorio = useMemo(() => crearRepositorioProgreso(almacen), [almacen]);
  const hoy = diaDe(ahora.toISOString());
  const desde = desdeCuando(periodo, hoy);

  const consulta = useQuery({
    queryKey: ['progreso', usuarioId, desde],
    queryFn: async () => {
      const hechos = await repositorio.hechos(desde);
      // Solo se abre lo último de cada clase, para decir cuál fue.
      const nombres = new Map<CosaHecha, string | null>();
      for (const { que, ultimo } of contar(entreDias(hechos, desde, hoy))) {
        nombres.set(que, await repositorio.nombreDe(ultimo, { usuarioId, claveDeDominio }));
      }
      return { hechos, nombres };
    },
    staleTime: 0,
  });
  const { data, refetch } = consulta;
  const volverAContar = useCallback(() => void refetch(), [refetch]);
  useAlVolverAVerse(volverAContar);

  const { hechos, consultas } = useTodoLoHecho(data?.hechos, desde, ahora);
  const nombres = data?.nombres;
  const contado = useMemo(
    () =>
      hechos === null
        ? { cuentas: undefined, dias: undefined }
        : {
            cuentas: contar(hechos).map((cuenta) => ({
              ...cuenta,
              nombre: cuenta.ultimo.nombre ?? nombres?.get(cuenta.que) ?? null,
            })),
            dias: diasConAlgo(hechos),
          },
    [hechos, nombres],
  );
  return { ...contado, sinCargar: cargaFallida(consulta, ...consultas) };
}
