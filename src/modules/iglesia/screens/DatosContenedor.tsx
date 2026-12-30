// Los datos de la iglesia y su código, para quien la administra.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { FormularioAbierto } from '@modules/borradores/components/FormularioAbierto';
import { PantallaBase } from '@shared/components/PantallaBase';
import { PantallaConError } from '@shared/components/PantallaConError';
import { cargaFallida, falloDeLoUltimo } from '@shared/errores/fallos';
import type { FichaDeIglesia } from '@shared/services/supabase/repositorioOrganizarIglesia';

import type { ParaOrganizar } from '../components/comunesDeOrganizar';
import {
  useAccionDeOrganizar,
  useCambiarCodigo,
  useFichaDeIglesia,
  useRepositorioOrganizar,
} from '../hooks/useOrganizar';
import {
  BORRADORES_DE_IGLESIA,
  claveDeBorrador,
  esquemaFormularioDatos,
  puedeCerrarLaIglesia,
} from '../models/organizar';
import { zonaDeEsteTelefono } from '../services/esteTelefono';
import { formularioDeDatos } from '../use-cases/datosDeIglesia';
import { PantallaCodigo } from './PantallaCodigo';
import { PantallaDatos } from './PantallaDatos';
import { PantallaDatosYCodigo } from './PantallaDatosYCodigo';

export interface PropsDatosContenedor extends ParaOrganizar {
  /** Ya no hay iglesia que organizar. */
  readonly alCerrada: () => void;
}

export function DatosContenedor({
  iglesia,
  quien,
  repositorio,
  alCerrada,
  alVolver,
}: PropsDatosContenedor) {
  const { t } = useTranslation();
  const [abierto, setAbierto] = useState<'datos' | 'codigo' | null>(null);
  const ficha = useFichaDeIglesia(iglesia.id, repositorio);
  const accion = useAccionDeOrganizar(repositorio);
  const cambiarCodigo = useCambiarCodigo(repositorio);
  const titulo = t('iglesia.organizar.partes.datos.titulo');

  const sinCargar = cargaFallida(ficha);
  if (sinCargar !== null) {
    return <PantallaConError titulo={titulo} carga={sinCargar} alVolver={alVolver} />;
  }
  // Sin ella es que ya no se está dentro, y de aquí se sale solo.
  if (ficha.data === undefined || ficha.data === null) {
    return (
      <PantallaBase titulo={titulo} mensajeCargando={t('comun.cargando')} alVolver={alVolver} />
    );
  }

  const cerrar = (): void => setAbierto(null);
  if (abierto === 'codigo') {
    return (
      <PantallaCodigo
        codigo={ficha.data.codigo}
        alGuardar={(codigo) => cambiarCodigo.mutateAsync({ iglesiaId: iglesia.id, codigo })}
        alCerrar={cerrar}
      />
    );
  }
  if (abierto === 'datos') {
    return <EscribirDatos ficha={ficha.data} repositorio={repositorio} alCerrar={cerrar} />;
  }
  return (
    <PantallaDatosYCodigo
      ficha={ficha.data}
      trabajando={accion.isPending}
      fallo={falloDeLoUltimo([accion, 'errores.cambio'])}
      alCambiarCodigo={() => setAbierto('codigo')}
      alCambiarDatos={() => setAbierto('datos')}
      alCerrarIglesia={
        puedeCerrarLaIglesia(quien)
          ? () =>
              accion.mutate(
                { hacer: 'cerrarIglesia', iglesiaId: iglesia.id },
                { onSuccess: alCerrada },
              )
          : undefined
      }
      alVolver={alVolver}
    />
  );
}

function EscribirDatos({
  ficha,
  repositorio,
  alCerrar,
}: Pick<ParaOrganizar, 'repositorio'> & {
  readonly ficha: FichaDeIglesia;
  readonly alCerrar: () => void;
}) {
  const { t } = useTranslation();
  const repo = useRepositorioOrganizar(repositorio);
  const accion = useAccionDeOrganizar(repositorio);
  // Lo de la red puede cambiar mientras se escribe. Lo que se abrió, no.
  const [partida] = useState(() => formularioDeDatos(ficha));
  return (
    <FormularioAbierto
      tipo={BORRADORES_DE_IGLESIA}
      clave={claveDeBorrador('iglesia', ficha.id)}
      esquema={esquemaFormularioDatos}
      titulo={t('iglesia.datos.titulo')}
      alVolver={alCerrar}
    >
      {({ aMedias }) => (
        <PantallaDatos
          partida={partida}
          aMedias={aMedias}
          zonaDeAqui={zonaDeEsteTelefono()}
          leerLoDeAhora={async () => {
            const ahora = await repo.iglesia(ficha.id);
            return ahora === null ? null : formularioDeDatos(ahora);
          }}
          alGuardar={async (escrito) => {
            await accion.mutateAsync({ hacer: 'cambiarDatos', ficha, escrito });
            alCerrar();
          }}
          alCancelar={alCerrar}
        />
      )}
    </FormularioAbierto>
  );
}
