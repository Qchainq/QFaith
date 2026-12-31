// El código de una iglesia, en grande, y cómo hacérselo llegar a alguien.
//
// La invitación dice qué aplicación es y qué hacer con el código: quien la recibe puede no
// saber nada de esto. Con el código se pide entrar, y alguien de la iglesia contesta.
import { useTranslation } from 'react-i18next';

import { CodigoParaCompartir } from '@shared/components/CodigoParaCompartir';

export interface PropsCodigoDeIglesia {
  readonly nombre: string;
  readonly codigo: string;
}

export function CodigoDeIglesia({ nombre, codigo }: PropsCodigoDeIglesia) {
  const { t } = useTranslation();
  return (
    <CodigoParaCompartir
      codigo={codigo}
      rotulo={t('iglesia.invitar.codigo')}
      mensaje={t('iglesia.invitar.mensaje', { nombre, codigo })}
      compartir={t('iglesia.invitar.compartir')}
      copiar={t('iglesia.invitar.copiar')}
      copiado={t('iglesia.invitar.copiado')}
    />
  );
}
