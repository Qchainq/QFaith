import { Linking } from 'react-native';

import {
  usePedirPermisoNotificaciones,
  usePermisoNotificaciones,
  useProbarAviso,
} from '@modules/notificaciones/hooks/useRecordatorios';

import type { PropsDeAjustes } from '../components/PantallaDeAjustes';
import { PantallaAvisos } from './PantallaAvisos';

export function AvisosContenedor(props: PropsDeAjustes) {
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
