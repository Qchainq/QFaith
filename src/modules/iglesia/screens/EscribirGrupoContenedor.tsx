// Abre el formulario de un grupo, con lo que hubiera a medias.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { FormularioAbierto } from '@modules/borradores/components/FormularioAbierto';
import { cargaFallida } from '@shared/errores/fallos';
import { generarUuid } from '@shared/services/crypto/aleatoriedad';
import type { GrupoDeIglesia } from '@shared/services/supabase/repositorioOrganizarIglesia';

import type { ParaOrganizar } from '../components/comunesDeOrganizar';
import {
  useAccionDeOrganizar,
  usePersonasDeIglesia,
  useRepositorioOrganizar,
} from '../hooks/useOrganizar';
import {
  BORRADORES_DE_IGLESIA,
  claveDeBorrador,
  esquemaFormularioGrupo,
} from '../models/organizar';
import { formularioDeGrupo } from '../use-cases/grupos';
import { PantallaEscribirGrupo } from './PantallaEscribirGrupo';

export interface PropsEscribirGrupoContenedor extends ParaOrganizar {
  /** `undefined` si es nuevo. */
  readonly grupo: GrupoDeIglesia | undefined;
  readonly alGuardado: (grupoId: string) => void;
}

export function EscribirGrupoContenedor({
  iglesia,
  repositorio,
  grupo,
  alGuardado,
  alVolver,
}: PropsEscribirGrupoContenedor) {
  const { t } = useTranslation();
  const repo = useRepositorioOrganizar(repositorio);
  const accion = useAccionDeOrganizar(repositorio);
  const personas = usePersonasDeIglesia(iglesia.id, repositorio);
  const esNuevo = grupo === undefined;
  const [idNuevo] = useState(generarUuid);
  // Lo de la red puede cambiar mientras se escribe. Lo que se abrió, no.
  const [partida] = useState(() => formularioDeGrupo(grupo?.id ?? idNuevo, grupo));

  return (
    <FormularioAbierto
      tipo={BORRADORES_DE_IGLESIA}
      clave={claveDeBorrador('grupo', grupo?.id ?? null, iglesia.id)}
      esquema={esquemaFormularioGrupo}
      titulo={t(esNuevo ? 'iglesia.grupo.nuevo' : 'iglesia.grupo.editar')}
      alVolver={alVolver}
    >
      {({ aMedias }) => (
        <PantallaEscribirGrupo
          partida={partida}
          esNuevo={esNuevo}
          aMedias={aMedias}
          deLaIglesia={{ personas: personas.data, sinCargar: cargaFallida(personas) }}
          leerLoDeAhora={
            grupo === undefined
              ? undefined
              : async () => {
                  const ahora = (await repo.grupos(iglesia.id)).find(({ id }) => id === grupo.id);
                  return ahora === undefined ? null : formularioDeGrupo(grupo.id, ahora);
                }
          }
          alGuardar={async (escrito) => {
            await accion.mutateAsync({
              hacer: 'guardarGrupo',
              iglesiaId: iglesia.id,
              escrito,
              esNuevo,
            });
            alGuardado(escrito.id);
          }}
          alCancelar={alVolver}
        />
      )}
    </FormularioAbierto>
  );
}
