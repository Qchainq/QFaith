// Quien ha pedido entrar, o que se le acompañe, y espera contestación.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Boton } from '@shared/components/Boton';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { useTema } from '@shared/theme/ProveedorTema';

import type { Solicitud } from '../models/iglesia';
import type { AccionDeIglesia } from '../use-cases/gestionIglesia';
import { PersonaDeIglesia } from './PersonaDeIglesia';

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
  const { espaciado } = useTema();
  if (solicitudes.length === 0) return null;

  return (
    <Seccion titulo={t('iglesia.solicitudes.titulo')}>
      {solicitudes.map((solicitud) => {
        const nombre = solicitud.nombre ?? t('iglesia.sinNombre');
        const contestar = (aceptar: boolean): void =>
          alHacer({ hacer: 'contestar', solicitud, aceptar });
        return (
          <Superficie key={solicitud.id} relleno="md" separacion="md">
            <PersonaDeIglesia
              nombre={solicitud.nombre}
              detalle={t(`iglesia.solicitudes.pide.${solicitud.clase}`, {
                donde: solicitud.donde,
              })}
            />
            {/* De quién es cada botón: con el lector, dos «Aceptar» seguidos no se
                distinguen. */}
            <View style={{ flexDirection: 'row', gap: espaciado.sm }}>
              <Boton
                compacto
                variante="secundario"
                color="azul"
                etiqueta={t('iglesia.solicitudes.noAceptar')}
                accessibilityHint={nombre}
                onPress={() => contestar(false)}
                deshabilitado={trabajando}
                estilo={{ flex: 1 }}
              />
              <Boton
                compacto
                etiqueta={t('iglesia.solicitudes.aceptar')}
                accessibilityHint={nombre}
                onPress={() => contestar(true)}
                deshabilitado={trabajando}
                estilo={{ flex: 1 }}
              />
            </View>
          </Superficie>
        );
      })}
    </Seccion>
  );
}
