// Baja los planes que se siguen mientras la aplicación está abierta, y sube lo leído a los
// grupos en los que se comparte.
//
// No pinta nada. Lo de bajar existe para quien estrena teléfono: sus inscripciones llegan con
// la sincronización, y sin esto los planes no estarían hasta entrar en su
// pantalla con conexión.
//
// Respeta lo mismo que la copia en la nube: es la persona quien dice cuándo se
// usan sus datos. Entrar en la pantalla de planes sí los baja siempre, porque ahí
// los está pidiendo.
import { usePuedeSincronizar } from '@modules/sincronizacion/hooks/usePuedeSincronizar';
import { useSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import { useEstadoSesion } from '@shared/state/estadoSesion';

import { useAvanceAlDia } from '../hooks/useLecturaEnGrupo';
import { useTraerMisPlanes } from '../hooks/usePlanes';

export function PlanesAlDia() {
  const { usuarioId } = useSincronizacion();
  // Bloqueada no hay claves con las que guardarlos.
  const abierta = useEstadoSesion((estado) => estado.fase === 'lista');
  const puede = usePuedeSincronizar(usuarioId);
  useTraerMisPlanes(abierta && puede);
  useAvanceAlDia(abierta && puede);
  return null;
}
