// Quien ha pedido entrar, o que se le acompañe, y espera contestación.
//
// Decir que no se pregunta antes: quien contesta no puede deshacerlo, y a la otra persona ya le
// habría llegado.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Boton } from '@shared/components/Boton';
import { Pareja } from '@shared/components/Pareja';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';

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
  if (solicitudes.length === 0) return null;

  return (
    <Seccion titulo={t('iglesia.solicitudes.titulo')}>
      {solicitudes.map((solicitud) => (
        <UnaSolicitud
          key={solicitud.id}
          solicitud={solicitud}
          trabajando={trabajando}
          alContestar={(aceptar) => alHacer({ hacer: 'contestar', solicitud, aceptar })}
        />
      ))}
    </Seccion>
  );
}

function UnaSolicitud({
  solicitud,
  trabajando,
  alContestar,
}: {
  readonly solicitud: Solicitud;
  readonly trabajando: boolean;
  readonly alContestar: (aceptar: boolean) => void;
}) {
  const { t } = useTranslation();
  const [preguntando, setPreguntando] = useState(false);
  // De quién es cada botón: con el lector, dos «Aceptar» seguidos no se distinguen.
  const comun = {
    compacto: true,
    accessibilityHint: solicitud.nombre ?? t('iglesia.sinNombre'),
    deshabilitado: trabajando,
  };
  return (
    <Superficie relleno="md" separacion="md">
      <PersonaDeIglesia
        nombre={solicitud.nombre}
        detalle={t(`iglesia.solicitudes.pide.${solicitud.clase}`, { donde: solicitud.donde })}
      />
      {preguntando ? (
        <>
          <Texto nivel="nota" accessibilityLiveRegion="polite">
            {t('iglesia.solicitudes.noAceptarQuePasa')}
          </Texto>
          <Pareja>
            <Boton
              {...comun}
              variante="secundario"
              color="azul"
              etiqueta={t('comun.cancelar')}
              onPress={() => setPreguntando(false)}
            />
            <Boton
              {...comun}
              variante="secundario"
              destructivo
              etiqueta={t('iglesia.solicitudes.noAceptarSi')}
              onPress={() => {
                setPreguntando(false);
                alContestar(false);
              }}
            />
          </Pareja>
        </>
      ) : (
        <Pareja>
          <Boton
            {...comun}
            variante="secundario"
            color="azul"
            etiqueta={t('iglesia.solicitudes.noAceptar')}
            onPress={() => setPreguntando(true)}
          />
          <Boton
            {...comun}
            etiqueta={t('iglesia.solicitudes.aceptar')}
            onPress={() => alContestar(true)}
          />
        </Pareja>
      )}
    </Superficie>
  );
}
