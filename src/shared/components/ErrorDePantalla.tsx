// Lo que se ve cuando una pantalla no ha podido traer lo suyo. Una sola forma de
// decirlo, y siempre con salida.
import { useTranslation } from 'react-i18next';

import { Boton } from '@shared/components/Boton';
import { EstadoVacio } from '@shared/components/EstadoVacio';

export interface PropsErrorDePantalla {
  /** Ya traducido. Sin él, que no se pudo abrir y que no se ha perdido nada. */
  readonly mensaje?: string;
  readonly alReintentar?: () => void;
}

export function ErrorDePantalla({ mensaje, alReintentar }: PropsErrorDePantalla) {
  const { t } = useTranslation();
  return (
    <EstadoVacio icono="sinConexion" tinte="neutro" mensaje={mensaje ?? t('errores.cargar')}>
      {alReintentar === undefined ? null : (
        <Boton variante="secundario" etiqueta={t('comun.reintentar')} onPress={alReintentar} />
      )}
    </EstadoVacio>
  );
}
