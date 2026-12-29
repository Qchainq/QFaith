import { useQuery } from '@tanstack/react-query';
import { useCallback, useMemo } from 'react';

import { useSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import { useAlVolverAVerse } from '@shared/navigation/alVolverAVerse';
import { claveDeDominio } from '@shared/services/keys/servicioClaves';

import { contar, desdeCuando, diasConAlgo, type Cuenta, type Periodo } from '../models/progreso';
import { crearRepositorioProgreso } from '../repositories/repositorioProgreso';

export interface CuentaConNombre extends Cuenta {
  /** Cómo se llama lo último, si se puede decir. */
  readonly nombre: string | null;
}

/**
 * Lo que se ha hecho en un periodo.
 *
 * Sale de lo que se escribe en casi todos los módulos, y ninguno sabe que se cuenta: por
 * eso se vuelve a contar cada vez que la pantalla está delante otra vez.
 */
export function useLoHecho(periodo: Periodo, hoy: string) {
  const { almacen, usuarioId } = useSincronizacion();
  const repositorio = useMemo(() => crearRepositorioProgreso(almacen), [almacen]);
  const desde = desdeCuando(periodo, hoy);

  const consulta = useQuery({
    queryKey: ['progreso', usuarioId, desde],
    queryFn: async () => {
      const hechos = await repositorio.hechos(desde);
      const cuentas: CuentaConNombre[] = [];
      for (const cuenta of contar(hechos, desde)) {
        const nombre = await repositorio.nombreDe(cuenta.ultimo, { usuarioId, claveDeDominio });
        cuentas.push({ ...cuenta, nombre });
      }
      return { cuentas, dias: diasConAlgo(hechos, desde) };
    },
    staleTime: 0,
  });
  const { data, isLoadingError, refetch } = consulta;
  const volverAContar = useCallback(() => void refetch(), [refetch]);
  useAlVolverAVerse(volverAContar);

  return { ...data, fallida: isLoadingError, volverAContar };
}
