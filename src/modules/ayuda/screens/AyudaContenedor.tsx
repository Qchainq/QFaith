import Constants from 'expo-constants';
import { useTranslation } from 'react-i18next';
import { Linking, Platform } from 'react-native';

import { useHayPuertas } from '@modules/autenticacion/hooks/usePuertas';
import { configuracion } from '@shared/constants/configuracion';
import { copiarTexto } from '@shared/services/compartir/texto';

import type { Aplicacion } from '../models/ayuda';
import { enlaceDeCorreo } from '../use-cases/enlaceDeCorreo';
import { PantallaAyuda } from './PantallaAyuda';

const APLICACION: Aplicacion = {
  version: Constants.expoConfig?.version ?? '',
  // En Android, `Version` es el número de la API y no el que ve la persona en sus ajustes.
  sistema:
    Platform.OS === 'android' ? `Android ${Platform.constants.Release}` : `iOS ${Platform.Version}`,
};

export interface PropsAyudaContenedor {
  /** Inyectable para las pruebas. */
  readonly correo?: string | null;
  readonly alVolver: () => void;
}

export function AyudaContenedor({
  correo = configuracion.ayuda.correo,
  alVolver,
}: PropsAyudaContenedor) {
  const { t } = useTranslation();
  const conPuertas = useHayPuertas();

  return (
    <PantallaAyuda
      correo={correo}
      aplicacion={APLICACION}
      conPuertas={conPuertas}
      alEscribir={async (motivo) => {
        if (correo === null) return;
        await Linking.openURL(
          enlaceDeCorreo({
            para: correo,
            asunto: t(`ayuda.contacto.asuntos.${motivo}`),
            // A la vista y en un correo que envía la persona: puede quitarlo.
            cuerpo: motivo === 'error' ? t('ayuda.contacto.cuerpoDelError', { ...APLICACION }) : '',
          }),
        );
      }}
      alCopiarCorreo={async () => {
        if (correo !== null) await copiarTexto(correo);
      }}
      alVolver={alVolver}
    />
  );
}
