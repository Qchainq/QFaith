// Lo que se ve cuando una pantalla no ha podido traer lo suyo. Una sola forma de
// decirlo, y siempre con salida.
import { useTranslation } from 'react-i18next';

import { Boton } from '@shared/components/Boton';
import { EstadoVacio } from '@shared/components/EstadoVacio';

export interface PropsErrorDePantalla {
  /** Ya traducido. Sin él, el genérico. */
  readonly mensaje?: string;
  readonly alReintentar?: () => void;
}

export function ErrorDePantalla({ mensaje, alReintentar }: PropsErrorDePantalla) {
  const { t } = useTranslation();
  return (
    <EstadoVacio icono="sinConexion" tinte="neutro" mensaje={mensaje ?? t('errores.generico')}>
      {alReintentar === undefined ? null : (
        <Boton variante="secundario" etiqueta={t('comun.reintentar')} onPress={alReintentar} />
      )}
    </EstadoVacio>
  );
}
