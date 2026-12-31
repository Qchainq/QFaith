// Sin iglesia, o para tener otra: entrar con un código, o abrir la propia. Pantalla pura.
//
// Qué verá y qué no se lee aquí, antes de decidir, y no después en un aviso legal.
import { useTranslation } from 'react-i18next';

import { ALTO_DE_TEMPLO, Templo } from '@shared/components/dibujos/Templo';
import { Desplazable } from '@shared/components/Desplazable';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Texto } from '@shared/components/Texto';

import { Puerta } from '../components/Puerta';
import { QueSeVe } from '../components/QueSeVe';
import { LIBRE_JUNTO_AL_TEMPLO } from './medidas';

export interface PropsPantallaPuertas {
  /** Ya se está en alguna. */
  readonly esOtra: boolean;
  readonly alTenerCodigo: () => void;
  readonly alCrear: () => void;
  /** Sin iglesia no hay menú donde cambiarlo. Solo si se ha dejado de recibir de alguien. */
  readonly alVerSinRecibir?: (() => void) | undefined;
  readonly alCerrar?: (() => void) | undefined;
}

export function PantallaPuertas({
  esOtra,
  alTenerCodigo,
  alCrear,
  alVerSinRecibir,
  alCerrar,
}: PropsPantallaPuertas) {
  const { t } = useTranslation();
  const cual = esOtra ? 'otra' : 'sinIglesia';
  return (
    <PantallaBase
      titulo={t(`iglesia.${cual}.titulo`)}
      dibujo={{ alto: ALTO_DE_TEMPLO, pintado: <Templo />, libre: LIBRE_JUNTO_AL_TEMPLO }}
      {...(alCerrar === undefined ? {} : { alVolver: alCerrar })}
    >
      <Desplazable>
        <Texto nivel="nota">{t(`iglesia.${cual}.texto`)}</Texto>
        <Puerta
          icono="clave"
          tinte="dorado"
          titulo={t('iglesia.puertas.codigo.titulo')}
          detalle={t('iglesia.puertas.codigo.detalle')}
          alPulsar={alTenerCodigo}
        />
        <Puerta
          icono="iglesia"
          tinte="arcilla"
          titulo={t('iglesia.puertas.crear.titulo')}
          detalle={t('iglesia.puertas.crear.detalle')}
          alPulsar={alCrear}
        />
        <QueSeVe />
        {alVerSinRecibir === undefined ? null : (
          <GrupoFilas>
            <Fila
              icono="ocultar"
              titulo={t('compartir.sinRecibir.titulo')}
              alPulsar={alVerSinRecibir}
            />
          </GrupoFilas>
        )}
      </Desplazable>
    </PantallaBase>
  );
}
