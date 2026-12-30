// Crear una iglesia, y lo que se ve al acabar: su código y por dónde seguir.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { FormularioAbierto } from '@modules/borradores/components/FormularioAbierto';
import { usePerfil } from '@modules/perfil/hooks/usePerfil';
import { PantallaBase } from '@shared/components/PantallaBase';
import type { RepositorioOrganizarIglesia } from '@shared/services/supabase/repositorioOrganizarIglesia';

import { TodaviaNo } from '../components/TodaviaNo';
import { useCrearIglesia, useSePuedeOrganizar } from '../hooks/useOrganizar';
import {
  BORRADORES_DE_IGLESIA,
  claveDeBorrador,
  esquemaFormularioIglesiaNueva,
} from '../models/organizar';
import type { IglesiaRecienCreada } from '../use-cases/crearIglesia';
import { PantallaCrearIglesia } from './PantallaCrearIglesia';
import { PantallaInvitacion, type SiguientePaso } from './PantallaInvitacion';

export interface PropsCrearContenedor {
  /** Inyectable para las pruebas: evita depender de la red. */
  readonly repositorio?: RepositorioOrganizarIglesia | undefined;
  /** Ya está creada, y se quiere hacer algo en ella o solo verla. */
  readonly alTerminar: (iglesiaId: string, paso: SiguientePaso | null) => void;
  readonly alCancelar: () => void;
}

export function CrearContenedor({ repositorio, alTerminar, alCancelar }: PropsCrearContenedor) {
  const { t } = useTranslation();
  const perfil = usePerfil();
  const sePuede = useSePuedeOrganizar(repositorio);
  const crear = useCrearIglesia(repositorio);
  const [creada, setCreada] = useState<IglesiaRecienCreada | null>(null);
  const titulo = t('iglesia.puertas.crear.titulo');

  if (creada !== null) {
    return (
      <PantallaInvitacion
        {...creada}
        alSeguir={(paso) => alTerminar(creada.id, paso)}
        alCerrar={() => alTerminar(creada.id, null)}
      />
    );
  }
  if (sePuede.data === false) return <TodaviaNo titulo={titulo} alVolver={alCancelar} />;
  // El nombre se propone una vez, al abrir: llegar tarde lo dejaría vacío.
  if (perfil.isPending) {
    return <PantallaBase forma="formulario" titulo={titulo} alVolver={alCancelar} />;
  }

  return (
    <FormularioAbierto
      tipo={BORRADORES_DE_IGLESIA}
      clave={claveDeBorrador('iglesia', null)}
      esquema={esquemaFormularioIglesiaNueva}
      titulo={titulo}
      alVolver={alCancelar}
    >
      {({ aMedias }) => (
        <PantallaCrearIglesia
          partida={{ nombre: '', ciudad: '', miNombre: perfil.data?.nombre ?? '', codigo: '' }}
          aMedias={aMedias}
          alCrear={async (escrito, alProbar) =>
            setCreada(await crear.mutateAsync({ escrito, alProbar }))
          }
          alCancelar={alCancelar}
        />
      )}
    </FormularioAbierto>
  );
}
