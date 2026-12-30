import { Linking } from 'react-native';

import {
  usePedirPermisoNotificaciones,
  usePermisoNotificaciones,
  useProbarAviso,
} from '@modules/notificaciones/hooks/useRecordatorios';
import { useVolver } from '@shared/navigation/volver';

import type { PropsDeAjustes } from '../components/PantallaDeAjustes';
import { usePropsDeAjustes } from '../hooks/usePropsDeAjustes';
import { PantallaAvisos, type PropsPantallaAvisos } from './PantallaAvisos';

export function AvisosContenedor(
  props: PropsDeAjustes & Pick<PropsPantallaAvisos, 'primeroLasHoras'>,
) {
  const { data: permiso } = usePermisoNotificaciones();
  const pedirPermiso = usePedirPermisoNotificaciones();
  const probar = useProbarAviso();
  return (
    <PantallaAvisos
      {...props}
      permiso={permiso}
      alPermitir={() => pedirPermiso.mutate()}
      alAbrirAjustesDelTelefono={() => void Linking.openSettings()}
      alProbar={probar.mutate}
      muestra={probar.isError ? 'fallida' : probar.isSuccess ? 'enviada' : undefined}
    />
  );
}

/** La misma, abierta encima de un formulario que dice que su aviso no sonará. */
export function AvisosDesdeFuera() {
  const { props } = usePropsDeAjustes();
  const alVolver = useVolver();
  return <AvisosContenedor {...props} primeroLasHoras alVolver={() => alVolver?.()} />;
}
