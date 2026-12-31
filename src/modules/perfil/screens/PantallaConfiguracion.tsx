// El tema, y la puerta a los demás ajustes con lo que hay puesto en cada uno. Pantalla pura.
import { useTranslation } from 'react-i18next';

import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Texto } from '@shared/components/Texto';
import { CATEGORIAS_QUE_AVISAN, esEspiritual } from '@shared/services/notificaciones/politica';

import { ElegirTema } from '../components/ElegirTema';
import { PantallaDeAjustes, type PropsDeAjustes } from '../components/PantallaDeAjustes';
import { hayHorasSinAvisos, type Ajustes } from '../models/perfil';
import { plazoEnPalabras } from './plazoEnPalabras';

export type DestinoDeConfiguracion = 'avisos' | 'bloqueo' | 'copia';

export interface PropsPantallaConfiguracion extends PropsDeAjustes {
  /** Si el teléfono no tiene ni código, no se bloquea aunque los ajustes digan que sí. */
  readonly puedeIdentificarse: boolean;
  readonly alAbrir: (destino: DestinoDeConfiguracion) => void;
}

/** Los tipos que no están apagados, ni uno a uno ni por querer ninguno al día. */
const losQuePuedenSonar = ({ notificaciones, avisosApagados, maxEspiritualesAlDia }: Ajustes) =>
  CATEGORIAS_QUE_AVISAN.filter(
    (tipo) =>
      notificaciones &&
      !avisosApagados.includes(tipo) &&
      (maxEspiritualesAlDia > 0 || !esEspiritual(tipo)),
  );

export function PantallaConfiguracion({
  alCambiar,
  alAbrir,
  puedeIdentificarse,
  ...resto
}: PropsPantallaConfiguracion) {
  const { t } = useTranslation();

  const losAvisos = (ajustes: Ajustes): string => {
    const suenan = losQuePuedenSonar(ajustes);
    const cuantos = { count: ajustes.maxEspiritualesAlDia };
    if (suenan.length === 0) return t('perfil.resumen.avisos.apagados');
    const conAgenda = suenan.includes('agenda');
    const conPagos = suenan.includes('finanzas');
    // El máximo al día no va con ellos.
    if (suenan.length === Number(conAgenda) + Number(conPagos)) {
      const cuales = !conPagos ? 'soloAgenda' : conAgenda ? 'soloAgendaYPagos' : 'soloPagos';
      return t(`perfil.resumen.avisos.${cuales}`);
    }
    if (!conAgenda) return t('perfil.resumen.avisos.sinAgenda', cuantos);
    return t(
      hayHorasSinAvisos(ajustes)
        ? 'perfil.resumen.avisos.hasta'
        : 'perfil.resumen.avisos.cualquierHora',
      cuantos,
    );
  };
  const elBloqueo = ({ bloqueoBiometrico, segundosBloqueo }: Ajustes): string => {
    if (!puedeIdentificarse) return t('perfil.resumen.bloqueo.nada');
    if (segundosBloqueo === 0) {
      return t(bloqueoBiometrico ? 'perfil.resumen.bloqueo.abrir' : 'perfil.resumen.bloqueo.nada');
    }
    // Con plazo se pide siempre al abrir: ver `pideIdentificarseAlAbrir`.
    return t('perfil.resumen.bloqueo.abrirYEspera', {
      plazo: plazoEnPalabras(segundosBloqueo, t),
    });
  };

  return (
    <PantallaDeAjustes {...resto} titulo={t('perfil.configuracion')}>
      {(ajustes) => (
        <>
          <ElegirTema valor={ajustes.tema} alElegir={(tema) => alCambiar({ tema })} />
          <GrupoFilas>
            <Fila
              icono="notificaciones"
              titulo={t('perfil.ajustes.titulo')}
              detalle={losAvisos(ajustes)}
              alPulsar={() => alAbrir('avisos')}
            />
            <Fila
              icono="privacidad"
              titulo={t('perfil.bloqueo.titulo')}
              detalle={elBloqueo(ajustes)}
              alPulsar={() => alAbrir('bloqueo')}
            />
            <Fila
              icono="nube"
              titulo={t('perfil.copia.titulo')}
              detalle={t(
                ajustes.respaldoEnNube
                  ? 'perfil.resumen.copia.encendida'
                  : 'perfil.resumen.copia.apagada',
              )}
              alPulsar={() => alAbrir('copia')}
            />
          </GrupoFilas>
          <Texto nivel="nota" tono="secundario" style={{ textAlign: 'center' }}>
            {t('perfil.tema.nota')}
          </Texto>
        </>
      )}
    </PantallaDeAjustes>
  );
}
