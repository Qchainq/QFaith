// Abre un evento por su identificador, en la iglesia que toca, también sin conexión.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { AvisoDeEvento } from '@modules/notificaciones/components/AvisoDeEvento';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { PantallaBase } from '@shared/components/PantallaBase';
import { PantallaConError } from '@shared/components/PantallaConError';
import { falloDeLoUltimo } from '@shared/errores/fallos';
import type { RepositorioIglesia } from '@shared/services/supabase/repositorioIglesia';
import type { RepositorioOrganizarIglesia } from '@shared/services/supabase/repositorioOrganizarIglesia';

import { useAccionDeIglesia, useEventosDeMisIglesias, useMisIglesias } from '../hooks/useIglesia';
import { useQuienOrganiza } from '../hooks/useOrganizar';
import { llevaElGrupo, organizaTodo } from '../models/organizar';
import { AvisarDeLaIglesia } from './AvisarDeLaIglesia';
import { PantallaEvento } from './PantallaEvento';

export interface PropsEventoContenedor {
  readonly eventoId: string;
  /** Inyectables para las pruebas: evitan depender de la red. */
  readonly repositorio?: RepositorioIglesia | undefined;
  readonly organizar?: RepositorioOrganizarIglesia | undefined;
  readonly alOrganizar: (iglesiaId: string, eventoId: string) => void;
  readonly alCerrar: () => void;
}

export function EventoContenedor({
  eventoId,
  repositorio,
  organizar,
  alOrganizar,
  alCerrar,
}: PropsEventoContenedor) {
  const { t } = useTranslation();
  const [avisando, setAvisando] = useState(false);
  const { eventos, sinCargar, buscando } = useEventosDeMisIglesias(repositorio);
  const mias = useMisIglesias(repositorio).data;
  const accion = useAccionDeIglesia(repositorio);
  const evento = eventos.find(({ id }) => id === eventoId);
  const suya = mias?.find(({ iglesia }) => iglesia.id === evento?.iglesiaId);
  const quien = useQuienOrganiza(suya, repositorio);
  const titulo = t('iglesia.evento.titulo');

  if (avisando) {
    return (
      <AvisarDeLaIglesia
        sobre="church_event"
        id={eventoId}
        repositorio={organizar}
        alCerrar={() => setAvisando(false)}
      />
    );
  }
  if (evento === undefined) {
    if (sinCargar !== null) {
      return <PantallaConError titulo={titulo} carga={sinCargar} alVolver={alCerrar} />;
    }
    return (
      <PantallaBase
        titulo={titulo}
        alVolver={alCerrar}
        {...(buscando ? { mensajeCargando: t('comun.cargando') } : {})}
      >
        <EstadoVacio
          icono="calendario"
          tinte="arcilla"
          titulo={t('iglesia.evento.noEsta')}
          mensaje={t('iglesia.evento.noEstaTexto')}
        />
      </PantallaBase>
    );
  }

  const leToca =
    quien !== null &&
    (organizaTodo(quien) || (evento.grupo !== null && llevaElGrupo(quien, evento.grupo.id)));
  return (
    <PantallaEvento
      evento={evento}
      iglesia={suya?.iglesia.nombre ?? null}
      sinCargar={sinCargar}
      fallo={falloDeLoUltimo([accion, 'errores.cambio'])}
      trabajando={accion.isPending}
      avisoDe={(cual) => <AvisoDeEvento evento={cual} />}
      alHacer={(que) => accion.mutate(que)}
      alOrganizar={leToca ? () => alOrganizar(evento.iglesiaId, evento.id) : undefined}
      alAvisar={() => setAvisando(true)}
      alCerrar={alCerrar}
    />
  );
}
