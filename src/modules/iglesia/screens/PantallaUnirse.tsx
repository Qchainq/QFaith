// Unirse a una iglesia con su código: la primera, o una más. Pantalla pura.
//
// Qué verá y qué no se lee aquí, antes de decidir, y no después en un aviso legal.
import { useTranslation } from 'react-i18next';

import { ALTO_DE_TEMPLO, Templo } from '@shared/components/dibujos/Templo';
import { Desplazable } from '@shared/components/Desplazable';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Texto } from '@shared/components/Texto';

import { QueSeVe } from '../components/QueSeVe';
import { UnirsePorCodigo, type PropsUnirsePorCodigo } from '../components/UnirsePorCodigo';
import { LIBRE_JUNTO_AL_TEMPLO } from './medidas';

export interface PropsPantallaUnirse extends PropsUnirsePorCodigo {
  /** Ya se está en otra. */
  readonly esOtra: boolean;
  /** Clave de i18n de lo último que se pulsó y no salió. */
  readonly fallo?: string | null;
  readonly alCerrar?: (() => void) | undefined;
}

export function PantallaUnirse({ esOtra, fallo = null, alCerrar, ...unirse }: PropsPantallaUnirse) {
  const { t } = useTranslation();
  return (
    <PantallaBase
      titulo={t(esOtra ? 'iglesia.otra.titulo' : 'iglesia.sinIglesia.titulo')}
      dibujo={{ alto: ALTO_DE_TEMPLO, pintado: <Templo />, libre: LIBRE_JUNTO_AL_TEMPLO }}
      fallo={fallo}
      {...(alCerrar === undefined ? {} : { alVolver: alCerrar })}
    >
      <Desplazable>
        <Texto nivel="nota">{t(esOtra ? 'iglesia.otra.texto' : 'iglesia.sinIglesia.texto')}</Texto>
        <UnirsePorCodigo {...unirse} />
        <QueSeVe />
      </Desplazable>
    </PantallaBase>
  );
}
