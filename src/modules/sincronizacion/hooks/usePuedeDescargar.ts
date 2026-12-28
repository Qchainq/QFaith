// Si ahora mismo se puede bajar algo grande que la persona ha pedido.
//
// No es `usePuedeSincronizar`: la copia en la nube habla de sus datos, y tenerla
// apagada no quita que quiera leer la Biblia sin conexión. «Solo con wifi» sí vale
// para las dos cosas.
import { useSoloConWifi } from '@modules/perfil/hooks/usePerfil';
import { useHayWifi } from '@shared/services/red/wifi';

export type PermisoDeDescarga = 'si' | 'esperaWifi' | 'noSeSabe';

export function usePuedeDescargar(usuarioId: string): PermisoDeDescarga {
  const soloConWifi = useSoloConWifi(usuarioId);
  const hayWifi = useHayWifi(soloConWifi === true);
  // Mientras no se sepa se espera: al abrir la aplicación, empezar por si acaso
  // gastaría los datos que se pidió no gastar.
  if (soloConWifi === null) return 'noSeSabe';
  return !soloConWifi || hayWifi ? 'si' : 'esperaWifi';
}
