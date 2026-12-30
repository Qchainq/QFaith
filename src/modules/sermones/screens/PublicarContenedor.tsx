// Los sermones que publica una iglesia. Se abre desde «Organizar».
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { FormularioAbierto } from '@modules/borradores/components/FormularioAbierto';
import { BORRADORES_DE_IGLESIA, claveDeBorrador } from '@modules/iglesia/models/organizar';
import { usePredicaciones } from '@modules/predicaciones/hooks/usePredicaciones';
import { PantallaBase } from '@shared/components/PantallaBase';
import { PantallaConError } from '@shared/components/PantallaConError';
import { cargaFallida } from '@shared/errores/fallos';
import { diaDe } from '@shared/i18n/fechas';
import { generarUuid } from '@shared/services/crypto/aleatoriedad';
import type {
  RepositorioOrganizarIglesia,
  SermonDeIglesia,
} from '@shared/services/supabase/repositorioOrganizarIglesia';
import { useRepositorioOrganizar } from '@modules/iglesia/hooks/useOrganizar';

import { usePublicarSermon, useSermonesQuePublico } from '../hooks/usePublicarSermones';
import { esquemaFormularioPublicacion } from '../models/publicacion';
import {
  formularioDePublicacion,
  ordenarPublicaciones,
  sermonQueSeGuarda,
} from '../use-cases/publicarSermon';
import { PantallaPublicados } from './PantallaPublicados';
import { PantallaPublicar } from './PantallaPublicar';

export interface PropsPublicarContenedor {
  readonly iglesia: { readonly id: string; readonly nombre: string };
  /** Inyectable para las pruebas: evita depender de la red. */
  readonly repositorio: RepositorioOrganizarIglesia | undefined;
  /** Cómo se le ve en la iglesia a quien lo publica. */
  readonly miNombre: string | null;
  readonly alVolver: () => void;
}

export function PublicarContenedor({
  iglesia,
  repositorio,
  miNombre,
  alVolver,
}: PropsPublicarContenedor) {
  const { t } = useTranslation();
  /** `null` es la lista. Sin `id`, uno nuevo. */
  const [abierto, setAbierto] = useState<{ readonly id: string | null } | null>(null);
  const sermones = useSermonesQuePublico(iglesia.id, repositorio);
  const titulo = t('iglesia.organizar.partes.sermones.titulo');

  const sinCargar = cargaFallida(sermones);
  if (sinCargar !== null) {
    return <PantallaConError titulo={titulo} carga={sinCargar} alVolver={alVolver} />;
  }
  if (sermones.data === undefined) {
    return (
      <PantallaBase titulo={titulo} mensajeCargando={t('comun.cargando')} alVolver={alVolver} />
    );
  }
  if (abierto !== null) {
    return (
      <Publicar
        key={abierto.id ?? 'nuevo'}
        iglesiaId={iglesia.id}
        sermon={sermones.data.find(({ id }) => id === abierto.id)}
        repositorio={repositorio}
        miNombre={miNombre}
        alCerrar={() => setAbierto(null)}
      />
    );
  }
  return (
    <PantallaPublicados
      iglesia={iglesia.nombre}
      sermones={ordenarPublicaciones(sermones.data)}
      alAbrir={(id) => setAbierto({ id })}
      alCrear={() => setAbierto({ id: null })}
      alVolver={alVolver}
    />
  );
}

function Publicar({
  iglesiaId,
  sermon,
  repositorio,
  miNombre,
  alCerrar,
}: {
  readonly iglesiaId: string;
  /** `undefined` si es nuevo. */
  readonly sermon: SermonDeIglesia | undefined;
  readonly repositorio: RepositorioOrganizarIglesia | undefined;
  readonly miNombre: string | null;
  readonly alCerrar: () => void;
}) {
  const { t } = useTranslation();
  const repo = useRepositorioOrganizar(repositorio);
  const accion = usePublicarSermon(repositorio);
  const predicaciones = usePredicaciones();
  const esNuevo = sermon === undefined;
  const [idNuevo] = useState(generarUuid);
  const hoy = diaDe(new Date().toISOString());
  // Lo de la red puede cambiar mientras se escribe. Lo que se abrió, no.
  const [partida] = useState(() => formularioDePublicacion(t, sermon?.id ?? idNuevo, sermon, hoy));

  return (
    <FormularioAbierto
      tipo={BORRADORES_DE_IGLESIA}
      clave={claveDeBorrador('sermon', sermon?.id ?? null, iglesiaId)}
      esquema={esquemaFormularioPublicacion}
      titulo={t(`sermones.publicar.${esNuevo ? 'nuevo' : 'editar'}`)}
      alVolver={alCerrar}
    >
      {({ aMedias }) => (
        <PantallaPublicar
          partida={partida}
          esNuevo={esNuevo}
          aMedias={aMedias}
          predicaciones={predicaciones.data?.todos ?? []}
          miNombre={miNombre}
          leerLoDeAhora={
            sermon === undefined
              ? undefined
              : async () => {
                  const ahora = (await repo.sermones(iglesiaId)).find(({ id }) => id === sermon.id);
                  return ahora === undefined
                    ? null
                    : formularioDePublicacion(t, sermon.id, ahora, hoy);
                }
          }
          alGuardar={async (escrito) => {
            await accion.mutateAsync({
              hacer: 'guardar',
              sermon: sermonQueSeGuarda(t, escrito, iglesiaId),
              publicado: escrito.publicado,
            });
            alCerrar();
          }}
          alRetirar={
            sermon?.estado === 'published'
              ? async () => {
                  await accion.mutateAsync({ hacer: 'retirar', sermonId: sermon.id });
                  alCerrar();
                }
              : undefined
          }
          alCancelar={alCerrar}
        />
      )}
    </FormularioAbierto>
  );
}
