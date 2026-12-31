// Repasa lo que va a leer la otra persona, y avisa una vez si puede herir. Volver a pulsar sin
// cambiarlo es decir que sí.
import { useCallback } from 'react';

import { avisarSiPuedeHerir } from '@shared/services/contenido/loQueHiere';

import { useASabiendas } from './useDeDos';

/** Se espera justo antes de guardar: lanza el aviso. */
export function useRepasarLoQueLeLlega(): (texto: string) => Promise<void> {
  const conAviso = useASabiendas();
  return useCallback(
    (texto) => conAviso(texto, async (aSabiendas) => avisarSiPuedeHerir(texto, aSabiendas)),
    [conAviso],
  );
}
