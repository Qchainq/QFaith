// Lo que se quería ver se ha borrado, o aún no ha llegado a este teléfono.
import { useTranslation } from 'react-i18next';

import { EstadoVacio } from '@shared/components/EstadoVacio';
import type { NombreIcono } from '@shared/components/Icono';
import { PantallaBase } from '@shared/components/PantallaBase';

import { useEnFinanzas } from '../../services/contextoFinanzas';

export function YaNoEsta({
  titulo,
  icono,
}: {
  /** Ya traducido: en qué parte se está. */
  readonly titulo: string;
  readonly icono: NombreIcono;
}) {
  const { t } = useTranslation();
  const { volver } = useEnFinanzas();
  return (
    <PantallaBase titulo={titulo} alVolver={volver}>
      <EstadoVacio icono={icono} mensaje={t('notificaciones.apertura.noExiste')} loTuyo />
    </PantallaBase>
  );
}
