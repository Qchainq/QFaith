// Orar por lo que se tiene apuntado, una cosa cada vez y sin nada más en la pantalla.
//
// No se anota que se haya orado, ni cuánto, ni cuándo: no es algo que haya que medir
// (invariante 12). Pasar a la siguiente es decir «amén».
import { useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { BotonesDeCabecera } from '@shared/components/BotonesDeCabecera';
import { AIRE_ARRIBA } from '@shared/components/Cabecera';
import { ALTO_HASTA_LA_LUNA, Noche } from '@shared/components/dibujos/Noche';
import { Nombres } from '@shared/components/Nombres';
import { Texto } from '@shared/components/Texto';
import { useIntento } from '@shared/errores/fallos';
import { useAtras } from '@shared/navigation/atras';
import { useMarco } from '@shared/state/estadoMarco';
import { medidaDe } from '@shared/theme/dimensiones';
import { ProveedorTono, SobreLaCabecera, useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';
import { useMovimientoReducido } from '@shared/theme/useMovimientoReducido';

import type { EstadoPeticion, Peticion } from '../models/peticion';

export interface PropsMomentoDeOrar {
  readonly peticion: Peticion;
  /** Por cuál se va, de cuántas. */
  readonly numero: number;
  readonly total: number;
  /** Lo que la lleva al Memorial, si se acaba de dar por respondida. */
  readonly recuerdo: ReactNode;
  readonly alAmen: () => void;
  readonly alAnotar: () => void;
  readonly alCambiarEstado: (estado: EstadoPeticion) => Promise<void>;
  readonly alEditar: () => void;
  readonly alCerrar: () => void;
}

export function MomentoDeOrar(props: PropsMomentoDeOrar) {
  return (
    <ProveedorTono tono="marino">
      <SobreLaCabecera>
        <Dentro {...props} />
      </SobreLaCabecera>
    </ProveedorTono>
  );
}

function Dentro({
  peticion: { id, titulo, detalle, personas, estado },
  numero,
  total,
  recuerdo,
  alAmen,
  alAnotar,
  alCambiarEstado,
  alEditar,
  alCerrar,
}: PropsMomentoDeOrar) {
  const { t } = useTranslation();
  const { escena, espaciado, movimiento } = useTema();
  const margenes = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { lateral } = medidaDe(width, height);
  const quieto = useMovimientoReducido();
  const { error, intentar } = useIntento();
  useMarco({ arriba: 'light', abajo: 'light', sinPestanas: true });
  useAtras(() => {
    alCerrar();
    return true;
  });

  // Cada una aparece despacio, como quien pasa una hoja.
  const [aparece] = useState(() => new Animated.Value(quieto ? 1 : 0));
  useEffect(() => {
    if (quieto) return;
    aparece.setValue(0);
    Animated.timing(aparece, {
      toValue: 1,
      duration: movimiento.duracion.lenta,
      useNativeDriver: true,
    }).start();
  }, [id, aparece, quieto, movimiento]);

  const [altoDelTexto, setAltoDelTexto] = useState(0);
  const arriba = margenes.top + AIRE_ARRIBA + AREA_TACTIL_MINIMA;
  const libre = height - ALTO_HASTA_LA_LUNA - arriba;
  const respondida = estado === 'answered';
  const cambiarA = (otro: EstadoPeticion): void =>
    void intentar(() => alCambiarEstado(otro), 'errores.cambio');

  return (
    <View style={{ flex: 1, backgroundColor: escena.lomasDeNoche[1] }}>
      <Noche lunaCubierta={altoDelTexto > libre} />
      <View
        style={{
          paddingTop: margenes.top + AIRE_ARRIBA,
          paddingHorizontal: lateral,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <BotonesDeCabecera
          botones={[{ icono: 'cerrar', etiqueta: t('comun.cerrar'), alPulsar: alCerrar }]}
        />
        {total === 1 ? null : (
          <Texto nivel="etiqueta">{t('oracion.momento.cual', { numero, total })}</Texto>
        )}
        <BotonesDeCabecera
          botones={[{ icono: 'editar', etiqueta: t('oracion.editar'), alPulsar: alEditar }]}
        />
      </View>

      <ScrollView
        key={id}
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
            paddingTop: Math.max(espaciado.xl, libre * 0.24),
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
            {titulo}
          </Texto>
          {detalle === '' ? null : (
            <Texto
              nivel="lectura"
              serif
              style={{ textAlign: 'center', maxWidth: 270, color: escena.sobreSecundario }}
            >
              {detalle}
            </Texto>
          )}
          <Nombres nombres={personas} centrados />
        </Animated.View>
      </ScrollView>

      <View
        style={{
          gap: espaciado.sm + 2,
          paddingHorizontal: lateral,
          paddingBottom: Math.max(margenes.bottom, espaciado.ml),
        }}
      >
        {error === null ? null : <Aviso clase="error" texto={t(error)} />}
        {respondida ? (
          <>
            <Texto nivel="nota" style={{ textAlign: 'center' }} accessibilityLiveRegion="polite">
              {t('oracion.momento.respondida')}
            </Texto>
            {recuerdo}
          </>
        ) : (
          <Boton color="dorado" etiqueta={t('oracion.momento.amen')} onPress={alAmen} />
        )}
        <View style={{ flexDirection: 'row', gap: espaciado.sm + 2 }}>
          {respondida ? (
            <>
              <Boton
                variante="cristal"
                etiqueta={t('oracion.momento.deshacer')}
                onPress={() => cambiarA('active')}
                estilo={{ flex: 1 }}
              />
              <Boton
                variante="cristal"
                etiqueta={t('oracion.momento.seguir')}
                onPress={alAmen}
                estilo={{ flex: 1 }}
              />
            </>
          ) : (
            <>
              <Boton
                variante="cristal"
                etiqueta={t('oracion.anotarAvance')}
                onPress={alAnotar}
                estilo={{ flex: 1 }}
              />
              <Boton
                variante="cristal"
                etiqueta={t('oracion.respondida')}
                accessibilityLabel={t('oracion.marcarRespondida')}
                onPress={() => cambiarA('answered')}
                estilo={{ flex: 1 }}
              />
            </>
          )}
        </View>
      </View>
    </View>
  );
}
