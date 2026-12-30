import { useTranslation } from 'react-i18next';

import { pedirDesbloqueoBiometrico } from '@shared/services/keys/almacenSeguro';
import { useIdentificarse } from '@shared/services/seguridad/useIdentificarse';
import { usePuedeIdentificarse } from '@shared/services/seguridad/usePuedeIdentificarse';

import type { PropsDeAjustes } from '../components/PantallaDeAjustes';
import { PantallaBloqueo } from './PantallaBloqueo';

export function BloqueoContenedor({ alCambiar, error = null, ...resto }: PropsDeAjustes) {
  const { t } = useTranslation();
  const puedeIdentificarse = usePuedeIdentificarse();
  // Quien se encuentra el teléfono abierto podría quitar el bloqueo y volver otro día.
  const paraApagar = useIdentificarse(async () => {
    const esQuienDice = await pedirDesbloqueoBiometrico(t('perfil.bloqueo.apagarMotivo'));
    // Con un plazo puesto se pide también al abrir: quitarlo es quitar los dos.
    if (esQuienDice) alCambiar({ bloqueoBiometrico: false, segundosBloqueo: 0 });
    return esQuienDice;
  });
  return (
    <PantallaBloqueo
      {...resto}
      error={error ?? paraApagar.claveError}
      puedeIdentificarse={puedeIdentificarse}
      alCambiar={alCambiar}
      alApagar={() => void paraApagar.intentar()}
    />
  );
}
