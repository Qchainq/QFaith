// Lo que se apuntó al darla la última vez, delante de quien la vuelve a preparar: para eso se
// apuntó.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Aviso } from '@shared/components/Aviso';
import { FilaDesplegable } from '@shared/components/FilaDesplegable';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Texto } from '@shared/components/Texto';
import type { Vez } from '@shared/services/contenido/predicacion';

import { useCuando } from './cuando';

export interface PropsLaUltimaVez {
  readonly vez: Vez;
  /** Lo que se quiere que dure ahora. */
  readonly previstos: number | null;
  readonly hoy: string;
}

/** En el camino: cuándo fue, cuánto duró y qué se cambiaría. */
export function LaUltimaVez({ vez, previstos, hoy }: PropsLaUltimaVez) {
  const { t } = useTranslation();
  const { fecha, minutos } = vez;
  const cuando = useCuando(hoy)({ fecha, hora: null });
  const cambiaria = vez.cambiaria.trim();
  return (
    <Aviso
      icono="repetir"
      titulo={t('predicaciones.camino.ultimaVez.titulo')}
      texto={[
        [cuando, minutos === null ? null : t('predicaciones.despues.duro', { count: minutos })]
          .filter((parte) => parte !== null)
          .join('\u00A0· '),
        ...(minutos === null || previstos === null || previstos === minutos
          ? []
          : [t('predicaciones.camino.ultimaVez.ahora', { count: previstos })]),
      ].join('\n')}
    >
      {cambiaria === '' ? null : (
        <>
          <Texto nivel="etiqueta" style={{ paddingTop: 4 }}>
            {t('predicaciones.camino.ultimaVez.cambiarias')}
          </Texto>
          <Texto nivel="nota" numberOfLines={8}>
            {cambiaria}
          </Texto>
        </>
      )}
    </Aviso>
  );
}

/** Con el bosquejo delante: solo lo que se cambiaría, y plegado hasta que se pida. */
export function LoQueCambiarias({ vez }: Pick<PropsLaUltimaVez, 'vez'>) {
  const { t } = useTranslation();
  const [abierta, setAbierta] = useState(false);
  return (
    <GrupoFilas>
      <FilaDesplegable
        icono="repetir"
        nombre={t('predicaciones.camino.ultimaVez.titulo')}
        valor={t('predicaciones.camino.ultimaVez.plegada')}
        abierta={abierta}
        alAlternar={() => setAbierta(!abierta)}
      >
        <Texto>{vez.cambiaria.trim()}</Texto>
      </FilaDesplegable>
    </GrupoFilas>
  );
}
