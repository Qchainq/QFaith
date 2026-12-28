// Une la pantalla de cambiar el correo con lo que hubiera a medias en el teléfono.
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { PantallaBase } from '@shared/components/PantallaBase';
import { useEstadoSesion } from '@shared/state/estadoSesion';

import { correoPorConfirmar } from '../use-cases/cambiarCorreo';
import { PantallaCambiarCorreo, type AccionesDelCambioDeCorreo } from './PantallaCambiarCorreo';

export interface PropsCambiarCorreoContenedor {
  readonly acciones: AccionesDelCambioDeCorreo;
  readonly alVolver: () => void;
}

export function CambiarCorreoContenedor({ acciones, alVolver }: PropsCambiarCorreoContenedor) {
  const { t } = useTranslation();
  const usuarioId = useEstadoSesion((estado) => estado.usuario?.id ?? '');
  const correo = useEstadoSesion((estado) => estado.usuario?.correo ?? '');
  const porConfirmar = useQuery({
    queryKey: ['autenticacion', usuarioId, 'correoPorConfirmar'],
    queryFn: () => correoPorConfirmar(usuarioId),
    networkMode: 'always',
    // Se mira al entrar. Lo que pase después lo sabe la pantalla.
    staleTime: Infinity,
    gcTime: 0,
  });

  if (porConfirmar.data === undefined) {
    return (
      <PantallaBase
        titulo={t('autenticacion.cambiarCorreo.titulo')}
        mensajeCargando={t('comun.cargando')}
        alVolver={alVolver}
      />
    );
  }
  return (
    <PantallaCambiarCorreo
      correo={correo}
      porConfirmar={porConfirmar.data}
      acciones={acciones}
      alVolver={alVolver}
    />
  );
}
