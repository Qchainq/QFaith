// Contenedor de los cambios por decidir: la lista y, dentro, las dos versiones.
import { useState } from 'react';

import { useDecidir, usePorDecidir } from '../hooks/usePorDecidir';
import type { DosVersiones } from '../use-cases/porDecidir';
import { PantallaElegirVersion } from './PantallaElegirVersion';
import { PantallaPorDecidir } from './PantallaPorDecidir';

export interface PropsPorDecidirContenedor {
  readonly alVolver: () => void;
}

export function PorDecidirContenedor({ alVolver }: PropsPorDecidirContenedor) {
  const [abierto, setAbierto] = useState<string | null>(null);
  const consulta = usePorDecidir();
  const decidir = useDecidir();

  const pendientes = consulta.data ?? [];
  const versiones = pendientes.find(
    (pendiente): pendiente is DosVersiones =>
      pendiente.clase === 'dosVersiones' && pendiente.id === abierto,
  );

  // Si lo que se miraba ya no está —se decidió en otro sitio, o llegó una
  // versión más nueva—, se vuelve sola a la lista.
  if (versiones !== undefined) {
    return (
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
        alVolver={() => {
          decidir.reset();
          setAbierto(null);
        }}
      />
    );
  }

  return (
    <PantallaPorDecidir
      pendientes={pendientes}
      cargando={consulta.isPending}
      falloAlCargar={consulta.isError}
      guardando={decidir.isPending}
      falloAlGuardar={decidir.isError}
      alVer={(id) => {
        decidir.reset();
        setAbierto(id);
      }}
      alReintentar={({ id, tipo }) =>
        decidir.mutate({ clase: 'rechazado', id, tipo, hacer: 'reintentar' })
      }
      alBorrar={({ id, tipo }) => decidir.mutate({ clase: 'rechazado', id, tipo, hacer: 'borrar' })}
      alVolver={alVolver}
    />
  );
}
