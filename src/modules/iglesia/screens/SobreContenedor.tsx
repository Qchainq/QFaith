// De qué iglesia se trata y quién la lleva, para cualquiera que esté dentro.
import { useMutation } from '@tanstack/react-query';
import { Linking } from 'react-native';

import { cargaFallida, falloDeLoUltimo } from '@shared/errores/fallos';
import type { RepositorioIglesia } from '@shared/services/supabase/repositorioIglesia';
import type { RepositorioOrganizarIglesia } from '@shared/services/supabase/repositorioOrganizarIglesia';

import { useQuienesLaLlevan } from '../hooks/useIglesia';
import { useAccionDeOrganizar, useFichaDeIglesia } from '../hooks/useOrganizar';
import type { IglesiaConRol } from '../use-cases/gestionIglesia';
import { PantallaSobreLaIglesia } from './PantallaSobreLaIglesia';

export interface PropsSobreContenedor {
  readonly suya: IglesiaConRol;
  /** Inyectables para las pruebas: evitan depender de la red. */
  readonly repositorio?: RepositorioIglesia | undefined;
  readonly organizar?: RepositorioOrganizarIglesia | undefined;
  readonly alAvisar: () => void;
  readonly alCerrar: () => void;
}

export function SobreContenedor({
  suya: { iglesia, membresia },
  repositorio,
  organizar,
  alAvisar,
  alCerrar,
}: PropsSobreContenedor) {
  const ficha = useFichaDeIglesia(iglesia.id, organizar);
  const laLlevan = useQuienesLaLlevan(iglesia.id, repositorio);
  const dejar = useAccionDeOrganizar(organizar);
  const abrirFuera = useMutation({ mutationFn: (enlace: string) => Linking.openURL(enlace) });
  return (
    <PantallaSobreLaIglesia
      iglesia={iglesia}
      ficha={ficha.data ?? null}
      laLlevan={laLlevan.data}
      sinCargar={cargaFallida(ficha, laLlevan)}
      fallo={falloDeLoUltimo([abrirFuera, 'iglesia.sobre.sinAbrir'], [dejar, 'errores.cambio'])}
      miEncargo={membresia.rol}
      trabajando={dejar.isPending}
      alDejarElEncargo={() =>
        dejar.mutate({ hacer: 'darEncargo', membresiaId: membresia.id, encargo: 'member' })
      }
      alAbrirFuera={(enlace) => abrirFuera.mutate(enlace)}
      alAvisar={alAvisar}
      alCerrar={alCerrar}
    />
  );
}
