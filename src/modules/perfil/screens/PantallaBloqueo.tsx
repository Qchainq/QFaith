// Cuándo pide la aplicación que uno se identifique. Pantalla pura.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Interruptor } from '@shared/components/Interruptor';
import { Texto } from '@shared/components/Texto';
import { pideIdentificarseAlAbrir } from '@shared/services/seguridad/bloqueoAutomatico';
import { useTema } from '@shared/theme/ProveedorTema';

import { EleccionDeAjuste } from '../components/EleccionDeAjuste';
import { PantallaDeAjustes, type PropsDeAjustes } from '../components/PantallaDeAjustes';
import type { Ajustes } from '../models/perfil';
import { plazoCorto, plazoEnPalabras } from './plazoEnPalabras';

/** Plazos ofrecidos. `0` es «no bloquear», y es una opción legítima. */
export const PLAZOS_BLOQUEO = [30, 60, 300, 900, 0] as const;

const seIdentificaAlAbrir = ({ bloqueoBiometrico, segundosBloqueo }: Ajustes): boolean =>
  pideIdentificarseAlAbrir({
    pedirAlAbrir: bloqueoBiometrico,
    segundosDeEspera: segundosBloqueo,
  });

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
                valor={seIdentificaAlAbrir(ajustes)}
                // Con un plazo puesto se pide también al abrir, así que quitarlo es quitar
                // los dos: si no, el interruptor diría que no y se seguiría pidiendo.
                alCambiar={(valor) =>
                  alCambiar(
                    valor
                      ? { bloqueoBiometrico: true }
                      : { bloqueoBiometrico: false, segundosBloqueo: 0 },
                  )
                }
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
            // Quien no quiere que se cierre mientras la usa no está diciendo que se abra
            // sin preguntar: lo de arriba se queda como estaba.
            alElegir={(valor) =>
              alCambiar(
                valor === 0
                  ? { segundosBloqueo: 0, bloqueoBiometrico: seIdentificaAlAbrir(ajustes) }
                  : { segundosBloqueo: valor },
              )
            }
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
