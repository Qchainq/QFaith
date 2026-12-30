// Lo que se habló con el Acompañante, cuando ya no se ofrece: para leerlo y para borrarlo.
//
// Con el almacén y nada más: de aquí no se construye el servicio que envía.
import { useEffect, useState } from 'react';

import {
  useBorrarMemoria,
  useConversaciones,
  useMensajes,
  usePrepararDeteccion,
} from '@modules/ia/hooks/useIa';
import { PantallaConversacionesDeAntes } from '@modules/ia/screens/PantallaConversacionesDeAntes';
import { ProveedorVolver } from '@shared/navigation/volver';

export function ConversacionesDeAntes({ alVolver }: { readonly alVolver: () => void }) {
  // La ayuda de al lado se decide al enseñar cada mensaje, con esas mismas listas.
  usePrepararDeteccion();
  const [conversacionId, setConversacionId] = useState<string | null>(null);
  const [confirmandoBorrado, setConfirmandoBorrado] = useState(false);
  const conversaciones = useConversaciones();
  const mensajes = useMensajes(conversacionId);
  const borrar = useBorrarMemoria();
  const sinNinguna = conversaciones.data?.length === 0;

  useEffect(() => {
    // Borradas todas, aquí ya no queda nada que hacer.
    if (sinNinguna) alVolver();
  }, [sinNinguna, alVolver]);

  return (
    <ProveedorVolver alVolver={alVolver}>
      <PantallaConversacionesDeAntes
        conversaciones={conversaciones.data ?? []}
        conversacionId={conversacionId}
        mensajes={mensajes.data ?? []}
        cargando={conversaciones.isPending || mensajes.isPending}
        falloAlCargar={conversaciones.isError || mensajes.isError}
        confirmandoBorrado={confirmandoBorrado}
        borrando={borrar.isPending}
        falloAlBorrar={borrar.isError}
        alAbrirConversacion={setConversacionId}
        alReintentarCarga={() => {
          void conversaciones.refetch();
          void mensajes.refetch();
        }}
        alPedirBorrado={() => {
          borrar.reset();
          setConfirmandoBorrado(true);
        }}
        alCancelarBorrado={() => setConfirmandoBorrado(false)}
        alConfirmarBorrado={() =>
          borrar.mutate(undefined, {
            onSuccess: () => {
              setConfirmandoBorrado(false);
              setConversacionId(null);
            },
          })
        }
      />
    </ProveedorVolver>
  );
}
