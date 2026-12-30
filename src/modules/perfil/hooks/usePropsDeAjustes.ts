// Lo que recibe toda pantalla de ajustes, se llegue a ella desde donde se llegue.
import { useState } from 'react';

import { esErrorApp } from '@shared/errores/erroresApp';
import type { RepositorioPerfil } from '@shared/services/supabase/repositorioPerfil';

import type { PropsDeAjustes } from '../components/PantallaDeAjustes';
import { useAjustes, useGuardarAjustes } from './usePerfil';

export interface AjustesDePantalla {
  readonly props: Omit<PropsDeAjustes, 'alVolver'>;
  /** Lo que falló la última vez que se entró no es de ahora. */
  readonly olvidarFallo: () => void;
}

export function usePropsDeAjustes(repositorio?: RepositorioPerfil): AjustesDePantalla {
  const ajustes = useAjustes(repositorio);
  const guardar = useGuardarAjustes(repositorio);
  const [error, setError] = useState<string | null>(null);

  return {
    props: {
      ajustes: ajustes.data ?? null,
      cargando: ajustes.isPending,
      sinEnviar: ajustes.sinEnviar,
      error,
      alCambiar: (cambio) => {
        setError(null);
        guardar.mutate(cambio, {
          // Un fallo al encender la biometría no puede quedar en silencio:
          // el interruptor volvería a su sitio y parecería un error de la
          // aplicación en vez de un dispositivo sin huella configurada.
          onError: (causa) => setError(esErrorApp(causa) ? causa.claveMensaje : 'errores.generico'),
        });
      },
    },
    olvidarFallo: () => setError(null),
  };
}
