// Preparar la llave a partir de la contraseña tarda, y tarda a propósito: es lo
// que hace lento probar contraseñas ajenas. Quien espera tiene que saberlo, o
// pensará que la aplicación se ha quedado colgada.
import { useTranslation } from 'react-i18next';

import { Texto } from '@shared/components/Texto';

export function Espera({ clave = 'seguridad.abriendo' }: { readonly clave?: string }) {
  const { t } = useTranslation();
  return (
    <Texto nivel="nota" tono="secundario" accessibilityLiveRegion="polite">
      {t(clave)}
    </Texto>
  );
}
