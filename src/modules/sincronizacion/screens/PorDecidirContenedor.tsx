// Contenedor de los cambios por decidir: la lista y, dentro, las dos versiones.
import { useState } from 'react';

import { useDudasDeCuenta, useResolverDuda } from '@modules/perfil/hooks/usePerfil';
import { PuertaDelArca } from '@shared/components/PuertaDelArca';
import type { RepositorioPerfil } from '@shared/services/supabase/repositorioPerfil';

import { useDecidir, usePorDecidir } from '../hooks/usePorDecidir';
import type { DosVersiones } from '../use-cases/porDecidir';
import { PantallaElegirVersion } from './PantallaElegirVersion';
import { PantallaPorDecidir } from './PantallaPorDecidir';

export interface PropsPorDecidirContenedor {
  /** Sin decirlo, a la pantalla de antes. */
  readonly alVolver?: () => void;
  /** Inyectable para las pruebas: evita depender de la red. */
  readonly repositorioPerfil?: RepositorioPerfil;
}

export function PorDecidirContenedor({
  alVolver,
  repositorioPerfil,
}: PropsPorDecidirContenedor = {}) {
  const [abierto, setAbierto] = useState<string | null>(null);
  const consulta = usePorDecidir();
  const decidir = useDecidir();
  const dudas = useDudasDeCuenta(repositorioPerfil);
  const resolver = useResolverDuda(repositorioPerfil);

  const pendientes = consulta.data ?? [];
  const versiones = pendientes.find(
    (pendiente): pendiente is DosVersiones =>
      pendiente.clase === 'dosVersiones' && pendiente.id === abierto,
  );

  // Si lo que se miraba ya no está —se decidió en otro sitio, o llegó una
  // versión más nueva—, se vuelve sola a la lista.
  if (versiones !== undefined) {
    const volver = (): void => {
      decidir.reset();
      setAbierto(null);
    };
    return (
      <PuertaDelArca
        key={versiones.id}
        cerrada={versiones.local.contenido.protegida || versiones.remota.contenido.protegida}
        alVolver={volver}
      >
        <PantallaElegirVersion
          versiones={versiones}
          guardando={decidir.isPending}
          falloAlGuardar={decidir.isError}
          alElegir={(quedarseCon) =>
            decidir.mutate(
              { clase: 'dosVersiones', id: versiones.id, quedarseCon },
              { onSuccess: () => setAbierto(null) },
            )
          }
          alVolver={volver}
        />
      </PuertaDelArca>
    );
  }

  return (
    <PantallaPorDecidir
      pendientes={pendientes}
      dudas={dudas}
      cargando={consulta.isPending}
      falloAlCargar={consulta.isLoadingError}
      alReintentarCarga={() => void consulta.refetch()}
      guardando={decidir.isPending || resolver.isPending}
      falloAlGuardar={decidir.isError || resolver.isError}
      alResolver={(duda, eleccion) => resolver.mutate({ duda, eleccion })}
      alVer={(id) => {
        decidir.reset();
        setAbierto(id);
      }}
      alReintentar={({ id, tipo }) =>
        decidir.mutate({ clase: 'rechazado', id, tipo, hacer: 'reintentar' })
      }
      alBorrar={({ id, tipo }) => decidir.mutate({ clase: 'rechazado', id, tipo, hacer: 'borrar' })}
      {...(alVolver === undefined ? {} : { alVolver })}
    />
  );
}
