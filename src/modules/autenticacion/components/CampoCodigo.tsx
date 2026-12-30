// El código que llega por correo. El teclado es de números, y el teléfono ofrece el que
// acaba de recibir si sabe leerlo.
import { useTranslation } from 'react-i18next';

import { CampoTexto } from '@shared/components/CampoTexto';

export interface PropsCampoCodigo {
  readonly value: string;
  readonly onChangeText: (texto: string) => void;
  readonly onBlur: () => void;
  readonly deshabilitado: boolean;
  /** Ya traducido. */
  readonly error?: string;
}

export function CampoCodigo(props: PropsCampoCodigo) {
  const { t } = useTranslation();
  return (
    <CampoTexto
      etiqueta={t('autenticacion.recuperar.codigo')}
      keyboardType="number-pad"
      textContentType="oneTimeCode"
      autoComplete="one-time-code"
      autoCorrect={false}
      {...props}
    />
  );
}
