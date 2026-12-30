import { Linking } from 'react-native';

import {
  usePedirPermisoNotificaciones,
  usePermisoNotificaciones,
} from '@modules/notificaciones/hooks/useRecordatorios';

import type { PropsDeAjustes } from '../components/PantallaDeAjustes';
import { PantallaAvisos } from './PantallaAvisos';

export function AvisosContenedor(props: PropsDeAjustes) {
  const { data: permiso } = usePermisoNotificaciones();
  const pedirPermiso = usePedirPermisoNotificaciones();
  return (
    <PantallaAvisos
      {...props}
      permiso={permiso}
      alPermitir={() => pedirPermiso.mutate()}
      alAbrirAjustesDelTelefono={() => void Linking.openSettings()}
    />
  );
}
