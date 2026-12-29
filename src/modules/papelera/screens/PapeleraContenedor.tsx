// Contenedor de la papelera.
import { usePapelera, useRestaurar } from '../hooks/usePapelera';
import { PantallaPapelera } from './PantallaPapelera';

export interface PropsPapeleraContenedor {
  readonly alVolver: () => void;
  /** Inyectable para que la prueba no dependa del día en que se ejecute. */
  readonly ahora?: Date;
}

export function PapeleraContenedor({ alVolver, ahora }: PropsPapeleraContenedor) {
  const consulta = usePapelera(ahora);
  const restaurar = useRestaurar();

  return (
    <PantallaPapelera
      elementos={consulta.data ?? []}
      cargando={consulta.isPending}
      falloAlCargar={consulta.isLoadingError}
      alReintentarCarga={() => void consulta.refetch()}
      restaurando={restaurar.isPending}
      resultado={restaurar.isError ? 'error' : (restaurar.data ?? null)}
      alRestaurar={(elemento) => restaurar.mutate(elemento)}
      alVolver={alVolver}
    />
  );
}
