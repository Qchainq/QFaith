// Cuándo pide la aplicación que uno se identifique. Pantalla pura.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Interruptor } from '@shared/components/Interruptor';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

import { EleccionDeAjuste } from '../components/EleccionDeAjuste';
import { PantallaDeAjustes, type PropsDeAjustes } from '../components/PantallaDeAjustes';
import { plazoCorto, plazoEnPalabras } from './plazoEnPalabras';

/** Plazos ofrecidos. `0` es «no bloquear», y es una opción legítima. */
export const PLAZOS_BLOQUEO = [30, 60, 300, 900, 0] as const;

export function PantallaBloqueo({ alCambiar, error = null, ...resto }: PropsDeAjustes) {
  const { t } = useTranslation();
  const { espaciado } = useTema();

  return (
    <PantallaDeAjustes {...resto} titulo={t('perfil.bloqueo.titulo')}>
      {(ajustes) => (
        <>
          <View style={{ gap: espaciado.sm + espaciado.xs }}>
            <GrupoFilas>
              <Interruptor
                icono="identificarse"
                etiqueta={t('perfil.bloqueo.biometrico')}
                detalle={t('perfil.bloqueo.biometricoDetalle')}
                valor={ajustes.bloqueoBiometrico}
                alCambiar={(valor) => alCambiar({ bloqueoBiometrico: valor })}
              />
            </GrupoFilas>
            {/* Junto a su interruptor y no en lo alto de la pantalla: es donde la
                persona está mirando. */}
            {error === null ? null : <Aviso clase="error" texto={t(error)} />}
          </View>

          <EleccionDeAjuste
            titulo={t('perfil.bloqueo.espera')}
            nota={t(
              ajustes.segundosBloqueo === 0
                ? 'perfil.bloqueo.sinEsperaNota'
                : 'perfil.bloqueo.esperaNota',
            )}
            ofrecidos={PLAZOS_BLOQUEO}
            valor={ajustes.segundosBloqueo}
            etiquetaDe={(segundos) => plazoCorto(segundos, t)}
            nombreDe={(segundos) => plazoEnPalabras(segundos, t)}
            alElegir={(valor) => alCambiar({ segundosBloqueo: valor })}
          />

          <Aviso
            icono="seguridad"
            titulo={t('perfil.bloqueo.cifrados.titulo')}
            texto={t('perfil.bloqueo.cifrados.texto')}
          />
          <Texto nivel="nota" tono="secundario">
            {t('perfil.bloqueo.comoSeAbre')}
          </Texto>
        </>
      )}
    </PantallaDeAjustes>
  );
}
