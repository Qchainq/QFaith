// Quien ha pedido entrar, o que se le acompañe, y espera contestación.
import { useTranslation } from 'react-i18next';

import { Boton } from '@shared/components/Boton';
import { Renglon } from '@shared/components/Renglon';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';

import type { Solicitud } from '../models/iglesia';
import type { AccionDeIglesia } from '../use-cases/gestionIglesia';

export interface PropsSolicitudesPorContestar {
  readonly solicitudes: readonly Solicitud[];
  readonly trabajando: boolean;
  readonly alHacer: (accion: AccionDeIglesia) => void;
}

export function SolicitudesPorContestar({
  solicitudes,
  trabajando,
  alHacer,
}: PropsSolicitudesPorContestar) {
  const { t } = useTranslation();
  if (solicitudes.length === 0) return null;

  return (
    <Seccion titulo={t('iglesia.solicitudes.titulo')}>
      {solicitudes.map((solicitud) => {
        const nombre = solicitud.nombre ?? t('iglesia.sinNombre');
        const contestar = (aceptar: boolean): void =>
          alHacer({ hacer: 'contestar', solicitud, aceptar });
        return (
          <Superficie key={solicitud.id} separacion="xs">
            <Renglon
              icono="perfil"
              titulo={nombre}
              detalle={t(`iglesia.solicitudes.pide.${solicitud.clase}`, {
                donde: solicitud.donde,
              })}
            />
            {/* De quién es cada botón: con el lector, dos «Aceptar» seguidos no se
                distinguen. */}
            <Boton
              variante="secundario"
              etiqueta={t('iglesia.solicitudes.aceptar')}
              accessibilityHint={nombre}
              onPress={() => contestar(true)}
              deshabilitado={trabajando}
            />
            <Boton
              variante="texto"
              etiqueta={t('iglesia.solicitudes.noAceptar')}
              accessibilityHint={nombre}
              onPress={() => contestar(false)}
              deshabilitado={trabajando}
            />
          </Superficie>
        );
      })}
    </Seccion>
  );
}
