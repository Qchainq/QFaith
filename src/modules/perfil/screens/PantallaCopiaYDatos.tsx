// Dónde se guarda lo que uno escribe, y qué sale del teléfono. Pantalla pura.
//
// Los interruptores dicen lo que hacen y no prometen de más. El de estadísticas es el que
// más suspicacia despierta, y con razón: está apagado por defecto y nunca incluye nada de lo
// que la persona escribe.
import { useTranslation } from 'react-i18next';

import { LineaDeSincronizacion } from '@modules/sincronizacion/components/LineaDeSincronizacion';
import type { SituacionDeSincronizacion } from '@modules/sincronizacion/hooks/useSituacionDeSincronizacion';
import { Aviso } from '@shared/components/Aviso';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Interruptor } from '@shared/components/Interruptor';

import { PantallaDeAjustes, type PropsDeAjustes } from '../components/PantallaDeAjustes';

export interface PropsPantallaCopiaYDatos extends PropsDeAjustes {
  /** `null` si todavía no hay nada que decir. */
  readonly sincronizacion?: SituacionDeSincronizacion | null;
  readonly alExportar: () => void;
}

export function PantallaCopiaYDatos({
  sincronizacion = null,
  alExportar,
  alCambiar,
  ...resto
}: PropsPantallaCopiaYDatos) {
  const { t } = useTranslation();

  return (
    <PantallaDeAjustes {...resto} titulo={t('perfil.copia.titulo')}>
      {(ajustes) => (
        <>
          <GrupoFilas>
            <Interruptor
              icono="nube"
              etiqueta={t('perfil.ajustes.respaldoEnNube')}
              explicacion={t('perfil.ajustes.respaldoEnNubeNota')}
              valor={ajustes.respaldoEnNube}
              alCambiar={(valor) => alCambiar({ respaldoEnNube: valor })}
            />
            {/* Con la copia apagada sigue valiendo: también para las descargas. */}
            <Interruptor
              icono="wifi"
              etiqueta={t('perfil.ajustes.soloConWifi')}
              explicacion={t('perfil.ajustes.soloConWifiNota')}
              valor={ajustes.soloConWifi}
              alCambiar={(valor) => alCambiar({ soloConWifi: valor })}
            />
            <Interruptor
              icono="medir"
              etiqueta={t('perfil.ajustes.analitica')}
              explicacion={t('perfil.ajustes.analiticaNota')}
              valor={ajustes.analitica}
              alCambiar={(valor) => alCambiar({ analitica: valor })}
            />
          </GrupoFilas>
          {ajustes.respaldoEnNube ? null : (
            <Aviso
              tinte="dorado"
              icono="nube"
              titulo={t('perfil.ajustes.respaldoApagado.titulo')}
              texto={t('perfil.ajustes.respaldoApagado.texto')}
            />
          )}
          <GrupoFilas>
            <Fila
              icono="exportar"
              tinte="oliva"
              titulo={t('exportacion.titulo')}
              detalle={t('perfil.detalles.exportacion')}
              alPulsar={alExportar}
            />
          </GrupoFilas>
          {/* Apagada, ya lo dice el aviso de arriba. */}
          {sincronizacion === null || !ajustes.respaldoEnNube ? null : (
            <LineaDeSincronizacion situacion={sincronizacion} />
          )}
        </>
      )}
    </PantallaDeAjustes>
  );
}
