// Un grupo por dentro, para quien lo lleva.
import { cargaFallida, falloDeLoUltimo } from '@shared/errores/fallos';
import type { RepositorioIglesia } from '@shared/services/supabase/repositorioIglesia';
import type { GrupoDeIglesia } from '@shared/services/supabase/repositorioOrganizarIglesia';

import type { ParaOrganizar } from '../components/comunesDeOrganizar';
import type { PropsGruposDeIglesia } from '../components/GruposDeIglesia';
import { useAccionDeIglesia } from '../hooks/useIglesia';
import {
  useAccionDeOrganizar,
  usePersonasDeIglesia,
  usePersonasDelGrupo,
} from '../hooks/useOrganizar';
import { organizaTodo } from '../models/organizar';
import { conSuNombre } from '../use-cases/personas';
import { PantallaGrupo } from './PantallaGrupo';

export interface PropsGrupoContenedor
  extends ParaOrganizar, Pick<PropsGruposDeIglesia, 'lecturaDe'> {
  readonly grupo: GrupoDeIglesia;
  /** Con el que se contesta a quien pide entrar. */
  readonly comoMiembro: RepositorioIglesia | undefined;
  readonly alEditar: () => void;
  readonly alPonerEvento: () => void;
}

export function GrupoContenedor({
  iglesia,
  quien,
  repositorio,
  comoMiembro,
  grupo,
  alEditar,
  alPonerEvento,
  lecturaDe,
  alVolver,
}: PropsGrupoContenedor) {
  const personas = usePersonasDeIglesia(iglesia.id, repositorio);
  const delGrupo = usePersonasDelGrupo(grupo.id, repositorio);
  const accion = useAccionDeOrganizar(repositorio);
  const contestar = useAccionDeIglesia(comoMiembro);
  const todo = organizaTodo(quien);

  return (
    <PantallaGrupo
      grupo={grupo}
      delGrupo={
        delGrupo.data === undefined ? undefined : conSuNombre(delGrupo.data, personas.data ?? [])
      }
      deLaIglesia={{ personas: personas.data, sinCargar: cargaFallida(personas) }}
      sinCargar={cargaFallida(delGrupo, personas)}
      trabajando={accion.isPending || contestar.isPending}
      fallo={falloDeLoUltimo([accion, 'errores.cambio'], [contestar, 'errores.cambio'])}
      alEditar={alEditar}
      alPonerEvento={alPonerEvento}
      lectura={lecturaDe?.(grupo.id, false)}
      alContestar={(que) => contestar.mutate(que)}
      alSacar={(membresiaId, alSalirBien) =>
        accion.mutate({ hacer: 'sacarDelGrupo', membresiaId }, { onSuccess: alSalirBien })
      }
      alPonerQuienLoLleva={
        todo
          ? (persona) =>
              accion.mutate({
                hacer: 'ponerQuienLoLleva',
                grupoId: grupo.id,
                usuarioId: persona?.usuarioId ?? null,
              })
          : undefined
      }
      alCerrarGrupo={
        todo
          ? () =>
              accion.mutate({ hacer: 'cerrarGrupo', grupoId: grupo.id }, { onSuccess: alVolver })
          : undefined
      }
      alVolver={alVolver}
    />
  );
}
