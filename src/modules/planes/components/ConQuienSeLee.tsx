// Con quién va a ser la lectura que se propone, y si se comparte lo que uno va leyendo.
import { useTranslation } from 'react-i18next';

import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Interruptor } from '@shared/components/Interruptor';

import type { SitioDeLectura } from '../models/loDelGrupo';

export interface PropsConQuienSeLee {
  readonly sitio: SitioDeLectura;
  readonly comparto: boolean;
  readonly alCompartir: (comparto: boolean) => void;
}

export function ConQuienSeLee({
  sitio: { alcance, nombre },
  comparto,
  alCompartir,
}: PropsConQuienSeLee) {
  const { t } = useTranslation();
  return (
    <GrupoFilas>
      <Fila
        icono="iglesia"
        tinte="oliva"
        titulo={alcance === 'group' ? nombre : t(`planes.grupo.proponer.${alcance}`)}
        detalle={t('planes.grupo.proponer.paraQuien')}
      />
      <Interruptor
        icono="ver"
        tinte="dorado"
        etiqueta={t('planes.grupo.compartir.etiqueta')}
        explicacion={t('planes.grupo.compartir.explicacion')}
        valor={comparto}
        alCambiar={alCompartir}
      />
    </GrupoFilas>
  );
}
