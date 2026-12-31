// Deja dicho si a este teléfono le falta por llegar lo que ya hubiera en la nube.
//
// Pasa en uno nuevo: mientras baja, si se corta, si la cuenta tiene la copia apagada o si se
// espera a una wifi. Las pantallas vacías lo leen de `estadoSincronizacion`.
import { useEffect, useState } from 'react';

import { useCopiaEnLaNube } from '@modules/perfil/hooks/usePerfil';
import type { AlmacenLocal } from '@shared/database/tipos';
import { useEstadoSincronizacion, type PorTraer } from '@shared/state/estadoSincronizacion';

import { usePuedeSincronizar } from './usePuedeSincronizar';

/** Lo normal es que llegue antes de esto, y entonces no hay nada que contar. */
const ESPERA_MS = 1500;

export function useContarLoPorTraer(
  sincronizacion: { readonly almacen: AlmacenLocal; readonly usuarioId: string } | null,
): void {
  const usuarioId = sincronizacion?.usuarioId ?? '';
  const { seSabe, encendida } = useCopiaEnLaNube(usuarioId);
  const puede = usePuedeSincronizar(usuarioId);
  const haFallado = useEstadoSincronizacion(({ claveError }) => claveError !== null);
  const acabo = useEstadoSincronizacion(({ ultimaCorrecta }) => ultimaCorrecta !== null);
  const [falta, setFalta] = useState(false);

  useEffect(() => {
    if (sincronizacion === null) return;
    let vigente = true;
    sincronizacion.almacen.seTrajoTodo().then(
      (todo) => {
        if (vigente) setFalta(!todo);
      },
      () => undefined,
    );
    return () => {
      vigente = false;
      setFalta(false);
    };
  }, [sincronizacion]);

  const porQue = (): PorTraer | null => {
    if (!falta || acabo) return null;
    if (seSabe && !encendida) return 'apagada';
    if (seSabe && !puede) return 'esperaWifi';
    return haFallado ? 'fallo' : 'llegando';
  };
  const por = porQue();

  useEffect(() => {
    const { anotarPorTraer } = useEstadoSincronizacion.getState();
    if (por !== 'llegando') {
      anotarPorTraer(por);
      return;
    }
    // Al volver a probar se sigue diciendo que falló: cambiarlo cada vez sería un parpadeo.
    if (useEstadoSincronizacion.getState().porTraer === 'fallo') return;
    const aviso = setTimeout(() => anotarPorTraer('llegando'), ESPERA_MS);
    return () => clearTimeout(aviso);
  }, [por]);
}
