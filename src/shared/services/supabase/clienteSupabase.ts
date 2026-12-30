// Cliente de Supabase. **Único archivo del proyecto que importa el SDK.**
//
// Invariante 10: ninguna pantalla, caso de uso ni repositorio de dominio
// habla con Supabase directamente. ESLint lo impone: `no-restricted-imports`
// prohíbe `@supabase/supabase-js` fuera de esta carpeta.
//
// Del SDK solo se aprovecha la parte de autenticación, que es la que aporta
// algo difícil de replicar bien: refresco de tokens antes de que caduquen y
// notificación de cambios de sesión. Las lecturas y escrituras de datos van
// por PostgREST directamente (ver `rest.ts`), donde se necesita control fino
// sobre las cabeceras `Prefer` y sobre los filtros de versión que implementan
// el control de concurrencia optimista.
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import { configuracion } from '@shared/constants/configuracion';

import { almacenamientoSesionSegura, type AlmacenamientoSesion } from './almacenamientoSesion';

interface ClienteEnUso {
  readonly cliente: SupabaseClient;
  /** Desde aquí no vuelve a leer ni a escribir la sesión guardada. */
  readonly desconectar: () => void;
}

let enUso: ClienteEnUso | null = null;

/**
 * Dónde guarda el SDK la sesión.
 *
 * Es el nombre que usaría por defecto, y tiene que seguir siéndolo: cambiarlo
 * cerraría la sesión de todo el mundo. Se fija aquí para poder borrarla sin
 * pasar por el SDK (ver `cerrarSesion`).
 */
export function claveDeSesion(): string {
  return `sb-${new URL(configuracion.supabase.url).hostname.split('.')[0]}-auth-token`;
}

export function clienteSupabase(): SupabaseClient {
  enUso ??= crearCliente();
  return enUso.cliente;
}

function crearCliente(): ClienteEnUso {
  let conectado = true;
  const storage: AlmacenamientoSesion = {
    getItem: async (clave) => (conectado ? almacenamientoSesionSegura.getItem(clave) : null),
    setItem: async (clave, valor) => {
      if (conectado) await almacenamientoSesionSegura.setItem(clave, valor);
    },
    removeItem: async (clave) => {
      if (conectado) await almacenamientoSesionSegura.removeItem(clave);
    },
  };
  const cliente = createClient(configuracion.supabase.url, configuracion.supabase.claveAnonima, {
    auth: {
      storage,
      storageKey: claveDeSesion(),
      autoRefreshToken: true,
      persistSession: true,
      // En una aplicación nativa no hay redirecciones con el token en la
      // URL; activarlo solo abriría una vía de entrada que no usamos.
      detectSessionInUrl: false,
    },
  });
  return {
    cliente,
    desconectar: () => {
      conectado = false;
      void cliente.auth.stopAutoRefresh();
    },
  };
}

/**
 * Deja el cliente de ahora sin acceso a la sesión guardada. El siguiente empieza limpio.
 *
 * Puede tener a medias una renovación o una salida, y no hay forma de cortárselas. Al
 * terminar guardaría la sesión de quien ya ha salido, o borraría la de quien ha entrado
 * después.
 */
export function soltarClienteSupabase(): void {
  enUso?.desconectar();
  enUso = null;
}

/**
 * Un cliente que lo olvida todo al soltarlo.
 *
 * Canjear el código de «olvidé mi contraseña» abre una sesión completa. Con el
 * cliente de siempre quedaría guardada en ese momento: quien lo dejara a medias
 * se encontraría dentro la próxima vez, sin haber elegido contraseña. Esta vive
 * solo en memoria hasta que la contraseña está cambiada.
 */
export function clienteDeUnSoloUso(): SupabaseClient {
  return createClient(configuracion.supabase.url, configuracion.supabase.claveAnonima, {
    auth: {
      storageKey: `${claveDeSesion()}-un-solo-uso`,
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });
}
