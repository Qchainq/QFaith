import { useConversaciones } from '@modules/ia/hooks/useIa';
import { configuracion } from '@shared/constants/configuracion';

import { PantallaCopiaYDatos, type PropsPantallaCopiaYDatos } from './PantallaCopiaYDatos';

export function CopiaYDatosContenedor(props: Omit<PropsPantallaCopiaYDatos, 'conversaciones'>) {
  const { data = [] } = useConversaciones();
  return (
    <PantallaCopiaYDatos
      {...props}
      // Encendido, ya se llega desde Inicio.
      conversaciones={configuracion.acompanante ? 0 : data.length}
    />
  );
}
