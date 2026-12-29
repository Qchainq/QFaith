// El nombre de lo que se escribe o se elige debajo.
import { useTranslation } from 'react-i18next';

import { Texto } from '@shared/components/Texto';

export interface PropsRotulo {
  /** Ya traducido por quien llama. */
  readonly texto: string;
  readonly opcional?: boolean;
}

export function Rotulo({ texto, opcional = false }: PropsRotulo) {
  const { t } = useTranslation();
  return (
    <Texto nivel="etiqueta">
      {texto}
      {opcional ? <Texto nivel="nota" tono="secundario">{` ${t('comun.opcional')}`}</Texto> : null}
    </Texto>
  );
}
