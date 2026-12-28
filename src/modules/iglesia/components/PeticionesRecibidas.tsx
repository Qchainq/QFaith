// Las oraciones que otras personas han compartido con esta.
import { useTranslation } from 'react-i18next';

import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useFechaLegible } from '@shared/i18n/useFechaLegible';

import type { Recibidas } from '../models/compartir';

export function PeticionesRecibidas({ peticiones, ilegibles, hayMas }: Recibidas) {
  const { t } = useTranslation();
  const legible = useFechaLegible();

  return (
    <Seccion titulo={t('compartir.recibidas.titulo')} descripcion={t('compartir.recibidas.nota')}>
      {peticiones.length === 0 && ilegibles === 0 ? (
        <Texto nivel="nota" tono="secundario">
          {t('compartir.recibidas.ninguna')}
        </Texto>
      ) : null}
      {peticiones.map((una) => (
        <Superficie key={una.id} separacion="xs">
          <Texto nivel="etiqueta" tono="acento">
            {una.de ?? t('iglesia.sinNombre')}
          </Texto>
          <Texto nivel="subtitulo">{una.titulo}</Texto>
          {una.detalle.length === 0 ? null : <Texto nivel="texto">{una.detalle}</Texto>}
          <Texto nivel="nota" tono="tenue">
            {`${t(`compartir.recibidas.por.${una.via}`)} · ${legible(una.recibidaEn)}`}
          </Texto>
        </Superficie>
      ))}
      {hayMas ? (
        <Texto nivel="nota" tono="secundario">
          {t('compartir.recibidas.hayMas')}
        </Texto>
      ) : null}
      {ilegibles === 0 ? null : (
        <Texto nivel="nota" tono="secundario">
          {t('compartir.recibidas.ilegibles', { count: ilegibles })}
        </Texto>
      )}
    </Seccion>
  );
}
