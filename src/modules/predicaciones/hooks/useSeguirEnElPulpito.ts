// Si la aplicación se cerró a mitad de una predicación, al abrirla se vuelve a ella.
//
// Con la gente delante no se puede ir a buscarla: Inicio, la lista, la predicación y
// «Predicar» son cuatro toques de más.
import { useEffect, useRef } from 'react';

import { useRepositorioBorradores } from '@modules/borradores/hooks/useBorradores';

import { CLAVE_DEL_CRONOMETRO } from '../models/clave';
import { esquemaCronometro, seEstabaDando } from '../models/cronometro';
import { TIPO_PREDICACION } from '../repositories/repositorioPredicaciones';
import { useRepositorioPredicaciones } from './usePredicaciones';

/** `listo`: ya se puede ir a ella. Se mira una vez, al abrir la aplicación. */
export function useSeguirEnElPulpito(
  listo: boolean,
  alSeguir: (predicacionId: string) => void,
): void {
  const borradores = useRepositorioBorradores();
  const predicaciones = useRepositorioPredicaciones();
  const actual = useRef(alSeguir);
  const mirado = useRef(false);
  useEffect(() => {
    actual.current = alSeguir;
  });
  useEffect(() => {
    if (!listo || mirado.current) return;
    mirado.current = true;
    void borradores
      .leer({ tipo: TIPO_PREDICACION, clave: CLAVE_DEL_CRONOMETRO }, esquemaCronometro)
      .then(async ({ contenido }) => {
        const deAntes = contenido?.valores;
        if (deAntes === undefined || !seEstabaDando(deAntes, Date.now())) return;
        // Se ha podido eliminar desde otro teléfono.
        const suya = await predicaciones.obtener(deAntes.predicacionId);
        if (suya !== null) actual.current(suya.id);
      })
      // Si no se puede leer, se entra por donde siempre.
      .catch(() => undefined);
  }, [listo, borradores, predicaciones]);
}
