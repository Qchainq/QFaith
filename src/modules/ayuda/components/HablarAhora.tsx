// Para quien lo está pasando mal: lo primero de la Ayuda, y en dos toques está hablando.
//
// Dice qué hacer en el orden en que importa, y dice también que aquí no hay nadie leyendo:
// quien escribe en la aplicación podría estar esperando que alguien conteste.
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { HojaInferior } from '@shared/components/HojaInferior';
import { Icono } from '@shared/components/Icono';
import { NotaPrivada } from '@shared/components/NotaPrivada';
import { Pulsable } from '@shared/components/Pulsable';
import { Renglon } from '@shared/components/Renglon';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

import { EscribirAAlguien, type PropsEscribirAAlguien } from './EscribirAAlguien';

export function TarjetaHablarAhora({ alPulsar }: { readonly alPulsar: () => void }) {
  const { t } = useTranslation();
  const { colores, espaciado, radios } = useTema();
  const { cabecera, sobre, cristal } = colores.tonos.arcilla;
  return (
    <Pulsable
      onPress={alPulsar}
      accessibilityLabel={t('ayuda.ahora.titulo')}
      accessibilityHint={t('ayuda.ahora.antes')}
      estiloInterior={{
        minHeight: 68,
        flexDirection: 'row',
        alignItems: 'center',
        gap: espaciado.sm + espaciado.xs,
        paddingVertical: espaciado.sm + espaciado.xs,
        paddingLeft: espaciado.sm + espaciado.xs,
        paddingRight: espaciado.md,
        borderRadius: radios.lg,
        backgroundColor: cabecera,
        boxShadow: colores.sombraTarjeta,
      }}
    >
      <View
        style={{
          width: AREA_TACTIL_MINIMA,
          height: AREA_TACTIL_MINIMA,
          borderRadius: radios.completo,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: cristal,
        }}
      >
        <Icono nombre="oracion" color={sobre} tamano={20} />
      </View>
      <View style={{ flex: 1 }}>
        <Texto nivel="nota" style={{ color: sobre }}>
          {t('ayuda.ahora.antes')}
        </Texto>
        <Texto nivel="boton" style={{ color: sobre }}>
          {t('ayuda.ahora.titulo')}
        </Texto>
      </View>
      <Icono nombre="seguir" color={sobre} tamano={20} />
    </Pulsable>
  );
}

export function HojaHablarAhora({
  alCerrar,
  children,
  ...escribir
}: PropsEscribirAAlguien & {
  readonly alCerrar: () => void;
  /** Cómo seguir con lo que se estaba haciendo, cuando ha salido sin buscarla. */
  readonly children?: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <HojaInferior titulo={t('ayuda.ahora.titulo')} alCerrar={alCerrar}>
      <View>
        <Renglon
          icono="llamar"
          tinte="error"
          titulo={t('ayuda.ahora.peligro.titulo')}
          detalle={t('ayuda.ahora.peligro.texto')}
        />
        <Renglon
          icono="iglesia"
          tinte="arcilla"
          titulo={t('ayuda.ahora.persona.titulo')}
          detalle={t('ayuda.ahora.persona.texto')}
        />
      </View>
      <EscribirAAlguien {...escribir} />
      <NotaPrivada icono="aviso" texto={t('ayuda.ahora.nadieLee')} />
      {children}
    </HojaInferior>
  );
}
