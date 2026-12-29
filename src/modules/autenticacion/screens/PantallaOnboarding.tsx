// La bienvenida: tres pasos, y el sol subiendo de uno a otro (Documento 10).
//
// Quien ya tiene cuenta puede entrar desde cualquiera. Lo que hace falta saber del
// acompañante y de la iglesia se cuenta al llegar a ellos, que es cuando importa.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Boton } from '@shared/components/Boton';
import { BotonesDeCabecera } from '@shared/components/BotonesDeCabecera';
import { Pulsable } from '@shared/components/Pulsable';
import { Texto } from '@shared/components/Texto';
import { useAtras } from '@shared/navigation/atras';
import { SobreLaCabecera, useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

import { SobreElPaisaje } from '../components/SobreElPaisaje';
import type { ModoAcceso } from './PantallaAcceso';

const PASOS = ['bienvenida', 'privacidad', 'ritmo'] as const;

/** En qué paso se está. Lo guarda quien la enseña, para volver a él desde la cuenta. */
export type PasoDeBienvenida = 0 | 1 | 2;

export interface PropsPantallaOnboarding {
  readonly paso: PasoDeBienvenida;
  readonly alCambiarPaso: (paso: PasoDeBienvenida) => void;
  readonly alTerminar: (modo: ModoAcceso) => void;
}

export function PantallaOnboarding({ paso, alCambiarPaso, alTerminar }: PropsPantallaOnboarding) {
  const { t } = useTranslation();
  const { escena } = useTema();
  const esElUltimo = paso === 2;
  const alAnterior = paso === 0 ? null : () => alCambiarPaso(paso === 2 ? 1 : 0);

  // En Android, «atrás» es el paso anterior; desde el primero, salir.
  useAtras(() => {
    if (alAnterior === null) return false;
    alAnterior();
    return true;
  });

  return (
    <SobreElPaisaje
      sol={paso}
      titulo={t(`onboarding.${PASOS[paso]}Titulo`)}
      texto={t(`onboarding.${PASOS[paso]}Texto`)}
      fila={
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <SobreLaCabecera>
            <BotonesDeCabecera
              botones={
                alAnterior === null
                  ? []
                  : [{ icono: 'volver', etiqueta: t('comun.volver'), alPulsar: alAnterior }]
              }
            />
          </SobreLaCabecera>
          {/* El sol lo dice con un dibujo; esto, a quien no lo ve. */}
          <View
            accessible
            accessibilityRole="progressbar"
            accessibilityLabel={t('onboarding.paso', { paso: paso + 1, de: PASOS.length })}
            accessibilityValue={{ min: 1, max: PASOS.length, now: paso + 1 }}
            style={{ flex: 1 }}
          />
          {esElUltimo ? null : (
            <Pulsable
              onPress={() => alTerminar('registro')}
              accessibilityLabel={t('onboarding.saltar')}
              estiloInterior={{ minHeight: AREA_TACTIL_MINIMA, justifyContent: 'center' }}
            >
              <Texto nivel="boton" style={{ color: escena.sobre }}>
                {t('onboarding.saltar')}
              </Texto>
            </Pulsable>
          )}
        </View>
      }
    >
      <Boton
        color="dorado"
        etiqueta={esElUltimo ? t('autenticacion.crearCuenta') : t('onboarding.siguiente')}
        onPress={() => (esElUltimo ? alTerminar('registro') : alCambiarPaso(paso === 0 ? 1 : 2))}
      />
      <Boton
        variante="cristal"
        etiqueta={t('autenticacion.yaTengoCuenta')}
        onPress={() => alTerminar('inicioSesion')}
      />
    </SobreElPaisaje>
  );
}
