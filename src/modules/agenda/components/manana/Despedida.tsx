// El día ya está preparado: una pantalla sin nada que hacer, para soltarlo.
//
// De noche, la misma que «Momento de orar»; si se preparó el día que empieza, el paisaje de la
// mañana. No se promete ni se atribuye nada: solo que lo importante ya está apuntado.
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Boton } from '@shared/components/Boton';
import { BotonesDeCabecera } from '@shared/components/BotonesDeCabecera';
import { AIRE_ARRIBA } from '@shared/components/Cabecera';
import { ALTO_HASTA_LA_LUNA, Noche } from '@shared/components/dibujos/Noche';
import { altoDelCielo, Paisaje } from '@shared/components/dibujos/Paisaje';
import { Texto } from '@shared/components/Texto';
import { useHoraLegible } from '@shared/i18n/useHoraLegible';
import { useAtras } from '@shared/navigation/atras';
import { useMarco } from '@shared/state/estadoMarco';
import { medidaDe } from '@shared/theme/dimensiones';
import { ProveedorTono, SobreLaCabecera, useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';
import { useMovimientoReducido } from '@shared/theme/useMovimientoReducido';

import type { LoPrimero } from '../../use-cases/organizar/prepararDia';

export interface PropsDespedida {
  /** Se ha preparado el día que empieza, y no el siguiente. */
  readonly esHoy: boolean;
  /** Las que se han elegido, por su orden. */
  readonly importantes: readonly string[];
  readonly primero: LoPrimero | null;
  /** A cambiar algo de lo que se acaba de dejar. */
  readonly alCambiar: () => void;
  readonly alVerlo: () => void;
  readonly alCerrar: () => void;
}

export function Despedida(props: PropsDespedida) {
  return (
    <ProveedorTono tono="marino">
      <SobreLaCabecera>
        <Dentro {...props} />
      </SobreLaCabecera>
    </ProveedorTono>
  );
}

const ANCHO_DE_LO_ESCRITO = 320;

function Dentro({ esHoy, importantes, primero, alCambiar, alVerlo, alCerrar }: PropsDespedida) {
  const { t } = useTranslation();
  const { escena, espaciado, movimiento } = useTema();
  const legible = useHoraLegible();
  const margenes = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { lateral } = medidaDe(width, height);
  const quieto = useMovimientoReducido();
  const cuando = esHoy ? 'hoy' : 'manana';
  useMarco({ arriba: 'light', abajo: 'light', sinPestanas: true });
  useAtras(() => {
    alCerrar();
    return true;
  });

  const [aparece] = useState(() => new Animated.Value(quieto ? 1 : 0));
  useEffect(() => {
    if (quieto) return;
    Animated.timing(aparece, {
      toValue: 1,
      duration: movimiento.duracion.lenta,
      useNativeDriver: true,
    }).start();
  }, [aparece, quieto, movimiento]);

  const [altoDelTexto, setAltoDelTexto] = useState(0);
  const arriba = margenes.top + AIRE_ARRIBA + AREA_TACTIL_MINIMA;
  const cielo = esHoy ? altoDelCielo(width, height) : height - ALTO_HASTA_LA_LUNA;
  const tapado = arriba + altoDelTexto > cielo;
  const comoEmpieza =
    primero === null
      ? null
      : primero.salir === null
        ? t(`agenda.organizar.manana.empieza.${cuando}`, { hora: legible(primero.hora) })
        : t('agenda.organizar.manana.fin.sales', {
            salir: legible(primero.salir),
            hora: legible(primero.hora),
          });

  return (
    <View
      onAccessibilityEscape={alCerrar}
      style={{
        flex: 1,
        backgroundColor: esHoy ? escena.montes.dia[3] : escena.lomasDeNoche[1],
      }}
    >
      {esHoy ? <Paisaje sol={0} cubierto={tapado} /> : <Noche lunaCubierta={tapado} />}
      <View
        style={{
          paddingTop: margenes.top + AIRE_ARRIBA,
          paddingHorizontal: lateral,
          flexDirection: 'row',
          justifyContent: 'space-between',
        }}
      >
        <BotonesDeCabecera
          botones={[{ icono: 'cerrar', etiqueta: t('comun.cerrar'), alPulsar: alCerrar }]}
        />
        <BotonesDeCabecera
          botones={[
            {
              icono: 'editar',
              etiqueta: t('agenda.organizar.manana.fin.cambiar'),
              alPulsar: alCambiar,
            },
          ]}
        />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: lateral + espaciado.sm,
          paddingBottom: espaciado.lg,
        }}
      >
        <Animated.View
          onLayout={({ nativeEvent }) => setAltoDelTexto(nativeEvent.layout.height)}
          style={{
            opacity: aparece,
            paddingTop: espaciado.lg,
            alignItems: 'center',
            gap: espaciado.md,
          }}
        >
          <Texto
            nivel="portada"
            serif
            accessibilityRole="header"
            accessibilityLiveRegion="polite"
            maxFontSizeMultiplier={1.5}
            style={{ textAlign: 'center' }}
          >
            {t(`agenda.organizar.manana.fin.titulo.${cuando}`)}
          </Texto>
          {comoEmpieza === null ? null : (
            <Texto
              nivel="lectura"
              serif
              style={{ textAlign: 'center', maxWidth: ANCHO_DE_LO_ESCRITO }}
            >
              {comoEmpieza}
            </Texto>
          )}
          {importantes.length === 0 ? null : (
            <View style={{ gap: espaciado.sm, maxWidth: ANCHO_DE_LO_ESCRITO }}>
              {importantes.map((titulo, i) => (
                <View
                  key={`${i}-${titulo}`}
                  accessible
                  style={{ flexDirection: 'row', gap: espaciado.sm }}
                >
                  <Texto nivel="subtitulo" serif style={{ color: escena.sobreSecundario }}>
                    {`${i + 1}.`}
                  </Texto>
                  <Texto nivel="subtitulo" serif style={{ flexShrink: 1 }}>
                    {titulo}
                  </Texto>
                </View>
              ))}
            </View>
          )}
          <Texto
            style={{
              textAlign: 'center',
              maxWidth: ANCHO_DE_LO_ESCRITO,
              color: escena.sobreSecundario,
            }}
          >
            {t(`agenda.organizar.manana.fin.despedida.${cuando}`)}
          </Texto>
        </Animated.View>
      </ScrollView>

      <View
        style={{
          gap: espaciado.sm + 2,
          paddingHorizontal: lateral,
          paddingBottom: Math.max(margenes.bottom, espaciado.ml),
        }}
      >
        <Boton
          color="dorado"
          etiqueta={t(`agenda.organizar.manana.fin.cerrar.${cuando}`)}
          onPress={alCerrar}
        />
        <Boton
          variante="cristal"
          etiqueta={t(`agenda.organizar.manana.fin.verlo.${cuando}`)}
          onPress={alVerlo}
        />
      </View>
    </View>
  );
}
