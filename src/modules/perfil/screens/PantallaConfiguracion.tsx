// El tema, y la puerta a los demás ajustes con lo que hay puesto en cada uno. Pantalla pura.
import { useTranslation } from 'react-i18next';

import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Texto } from '@shared/components/Texto';

import { ElegirTema } from '../components/ElegirTema';
import { PantallaDeAjustes, type PropsDeAjustes } from '../components/PantallaDeAjustes';
import type { Ajustes } from '../models/perfil';
import { plazoEnPalabras } from './plazoEnPalabras';

export type DestinoDeConfiguracion = 'avisos' | 'bloqueo' | 'copia';

export interface PropsPantallaConfiguracion extends PropsDeAjustes {
  readonly alAbrir: (destino: DestinoDeConfiguracion) => void;
}

export function PantallaConfiguracion({
  alCambiar,
  alAbrir,
  ...resto
}: PropsPantallaConfiguracion) {
  const { t } = useTranslation();

  const losAvisos = ({ notificaciones, maxEspiritualesAlDia }: Ajustes): string =>
    notificaciones
      ? t('perfil.resumen.avisos.hasta', { count: maxEspiritualesAlDia })
      : t('perfil.resumen.avisos.apagados');
  const elBloqueo = ({ bloqueoBiometrico, segundosBloqueo }: Ajustes): string => {
    if (segundosBloqueo === 0) {
      return t(bloqueoBiometrico ? 'perfil.resumen.bloqueo.abrir' : 'perfil.resumen.bloqueo.nada');
    }
    const plazo = plazoEnPalabras(segundosBloqueo, t);
    return bloqueoBiometrico
      ? t('perfil.resumen.bloqueo.abrirYEspera', { plazo })
      : t('perfil.resumen.bloqueo.espera', { plazo });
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
