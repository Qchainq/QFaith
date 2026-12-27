// Si ahora mismo se puede usar la red sin que la persona lo haya pedido.
//
// Lo miran la sincronización y las descargas de fondo. Con la copia en la nube
// apagada no va nada; con «solo con wifi», se espera a que la haya.
import { useCopiaEnLaNube } from '@modules/perfil/hooks/usePerfil';
import { useHayWifi } from '@shared/services/red/wifi';

export function usePuedeSincronizar(usuarioId: string): boolean {
  const { encendida, soloConWifi } = useCopiaEnLaNube(usuarioId);
  const hayWifi = useHayWifi(encendida && soloConWifi);
  return encendida && (!soloConWifi || hayWifi);
}
