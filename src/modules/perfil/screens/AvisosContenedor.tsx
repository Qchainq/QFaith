import { Linking } from 'react-native';

import { usePermisoNotificaciones } from '@modules/notificaciones/hooks/useRecordatorios';

import type { PropsDeAjustes } from '../components/PantallaDeAjustes';
import { PantallaAvisos } from './PantallaAvisos';

export function AvisosContenedor(props: PropsDeAjustes) {
  const { data: permiso } = usePermisoNotificaciones();
  return (
    <PantallaAvisos
      {...props}
      sinPermiso={permiso === 'denegado'}
      alAbrirAjustesDelTelefono={() => void Linking.openSettings()}
    />
  );
}
