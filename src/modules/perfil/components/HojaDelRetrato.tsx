// Poner la foto, cambiarla o quitarla. Va en una hoja, sobre el Perfil.
import { useTranslation } from 'react-i18next';

import { Aviso } from '@shared/components/Aviso';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { NotaPrivada } from '@shared/components/NotaPrivada';
import { Texto } from '@shared/components/Texto';
import type { DeDondeElRetrato } from '@shared/services/storage/selectorDeArchivos';

export interface PropsHojaDelRetrato {
  readonly hayFoto: boolean;
  readonly guardando: boolean;
  /** Clave de i18n de lo último que no se pudo hacer. */
  readonly error: string | null;
  readonly alElegir: (deDonde: DeDondeElRetrato) => void;
  readonly alQuitar: () => void;
}

export function HojaDelRetrato({
  hayFoto,
  guardando,
  error,
  alElegir,
  alQuitar,
}: PropsHojaDelRetrato) {
  const { t } = useTranslation();
  return (
    <>
      <GrupoFilas>
        <Fila
          icono="foto"
          titulo={t('perfil.retrato.elegir')}
          deshabilitada={guardando}
          alPulsar={() => alElegir('fotos')}
        />
        <Fila
          icono="camara"
          titulo={t('perfil.retrato.hacer')}
          deshabilitada={guardando}
          alPulsar={() => alElegir('camara')}
        />
        {hayFoto ? (
          <Fila
            icono="cerrar"
            tinte="neutro"
            titulo={t('perfil.retrato.quitar')}
            deshabilitada={guardando}
            alPulsar={alQuitar}
          />
        ) : null}
      </GrupoFilas>
      {guardando ? (
        <Texto nivel="nota" tono="secundario" accessibilityLiveRegion="polite">
          {t('perfil.retrato.guardando')}
        </Texto>
      ) : null}
      {error === null ? null : <Aviso clase="error" texto={t(error)} />}
      <NotaPrivada texto={t('perfil.retrato.soloTu')} />
    </>
  );
}
