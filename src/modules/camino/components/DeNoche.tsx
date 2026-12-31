// Donde se está quieto: orar, pedir por alguien, cerrar el camino. Una frase, la noche y nada más.
//
// Nada avanza solo ni se mide lo que se tarda: se pasa a lo siguiente cuando se quiere, y se sale
// cuando se quiere.
import { useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { BotonesDeCabecera } from '@shared/components/BotonesDeCabecera';
import { AIRE_ARRIBA } from '@shared/components/Cabecera';
import { ALTO_HASTA_LA_LUNA, Noche } from '@shared/components/dibujos/Noche';
import { Pareja } from '@shared/components/Pareja';
import { Texto } from '@shared/components/Texto';
import { Tramos } from '@shared/components/Tramos';
import { useAtras } from '@shared/navigation/atras';
import { useMarco } from '@shared/state/estadoMarco';
import {
  ANCHO_MAXIMO_LECTURA,
  esCompacta,
  esLetraGrande,
  medidaDe,
} from '@shared/theme/dimensiones';
import { ProveedorTono, SobreLaCabecera, useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';
import { useMovimientoReducido } from '@shared/theme/useMovimientoReducido';

/** Lo que tienen en común todos los pasos del recorrido. */
export interface EnElRecorrido {
  /** Empieza en 1. */
  readonly numero: number;
  readonly total: number;
  /** A lo de antes. `null` si es lo primero que se ha abierto: solo queda cerrar. */
  readonly alAtras: (() => void) | null;
  readonly alCerrar: () => void;
}

interface Accion {
  /** Ya traducida por quien llama. */
  readonly etiqueta: string;
  readonly alPulsar: () => void;
}

export interface PropsDeNoche extends Pick<EnElRecorrido, 'alAtras' | 'alCerrar'> {
  /** De qué paso se trata: «Ora». Ya traducido por quien llama. */
  readonly nombre?: string;
  readonly paso?: Pick<EnElRecorrido, 'numero' | 'total'>;
  /** Lo que se está viendo. Al cambiar, lo nuevo aparece despacio y desde arriba. */
  readonly clave: string;
  readonly children?: ReactNode;
  readonly principal?: Accion;
  /** Lo que se puede hacer además: una o dos cosas. */
  readonly otras?: readonly Accion[];
  readonly alSaltar?: (() => void) | undefined;
  /** Clave de i18n de lo último que no salió. */
  readonly fallo?: string | null;
}

export function DeNoche(props: PropsDeNoche) {
  return (
    <ProveedorTono tono="marino">
      <SobreLaCabecera>
        <Dentro {...props} />
      </SobreLaCabecera>
    </ProveedorTono>
  );
}

function Dentro({
  nombre,
  paso,
  clave,
  children,
  principal,
  otras = [],
  alSaltar,
  fallo = null,
  alAtras,
  alCerrar,
}: PropsDeNoche) {
  const { t } = useTranslation();
  const { escena, espaciado, movimiento } = useTema();
  const margenes = useSafeAreaInsets();
  const { width, height, fontScale } = useWindowDimensions();
  const medida = medidaDe(width, height);
  const { lateral } = medida;
  // Con la letra grande o el teléfono tumbado, los botones quietos taparían lo que se lee.
  const todoSeMueve = esLetraGrande(fontScale) || esCompacta(medida);
  const quieto = useMovimientoReducido();
  useMarco({ arriba: 'light', abajo: 'light', sinPestanas: true });
  useAtras(() => {
    (alAtras ?? alCerrar)();
    return true;
  });

  const [aparece] = useState(() => new Animated.Value(quieto ? 1 : 0));
  useEffect(() => {
    if (quieto) return;
    aparece.setValue(0);
    Animated.timing(aparece, {
      toValue: 1,
      duration: movimiento.duracion.lenta,
      useNativeDriver: true,
    }).start();
  }, [clave, aparece, quieto, movimiento]);

  const [altoDelTexto, setAltoDelTexto] = useState(0);
  const libre =
    height - ALTO_HASTA_LA_LUNA - margenes.top - AIRE_ARRIBA - AREA_TACTIL_MINIMA - espaciado.md;
  const cerrar = { icono: 'cerrar', etiqueta: t('comun.cerrar'), alPulsar: alCerrar } as const;
  const [una, otra] = otras;
  const pie = (
    <View
      style={{
        alignSelf: 'center',
        width: '100%',
        maxWidth: ANCHO_MAXIMO_LECTURA,
        gap: espaciado.sm + 2,
        paddingHorizontal: todoSeMueve ? 0 : lateral,
        paddingTop: todoSeMueve ? espaciado.lg : 0,
        paddingBottom: Math.max(margenes.bottom, espaciado.md),
      }}
    >
      {fallo === null ? null : <Aviso clase="error" texto={t(fallo)} />}
      {principal === undefined ? null : (
        <Boton color="dorado" etiqueta={principal.etiqueta} onPress={principal.alPulsar} />
      )}
      {una === undefined ? null : otra === undefined ? (
        <Boton variante="cristal" etiqueta={una.etiqueta} onPress={una.alPulsar} />
      ) : (
        <Pareja>
          <Boton variante="cristal" etiqueta={una.etiqueta} onPress={una.alPulsar} />
          <Boton variante="cristal" etiqueta={otra.etiqueta} onPress={otra.alPulsar} />
        </Pareja>
      )}
      {alSaltar === undefined ? null : (
        <Boton
          variante="texto"
          compacto
          etiqueta={t('camino.recorrido.saltar')}
          onPress={alSaltar}
        />
      )}
    </View>
  );

  return (
    <View
      onAccessibilityEscape={alCerrar}
      style={{ flex: 1, backgroundColor: escena.lomasDeNoche[1] }}
    >
      <Noche lunaCubierta={altoDelTexto > libre} />
      <View
        style={{
          gap: espaciado.sm + espaciado.xs,
          paddingTop: margenes.top + AIRE_ARRIBA,
          paddingHorizontal: lateral,
        }}
      >
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: espaciado.sm,
          }}
        >
          <BotonesDeCabecera
            botones={[
              alAtras === null
                ? cerrar
                : { icono: 'volver', etiqueta: t('camino.recorrido.volver'), alPulsar: alAtras },
            ]}
          />
          {nombre === undefined ? null : (
            <Texto nivel="subtitulo" serif style={{ flexShrink: 1, textAlign: 'center' }}>
              {nombre}
            </Texto>
          )}
          {alAtras === null ? (
            // Lo que ocupa el botón del otro lado: el nombre queda en medio.
            <View style={{ width: AREA_TACTIL_MINIMA }} />
          ) : (
            <BotonesDeCabecera botones={[cerrar]} />
          )}
        </View>
        {paso === undefined ? null : (
          <Tramos
            etiqueta={t('camino.recorrido.paso', paso)}
            total={paso.total}
            hechos={paso.numero - 1}
            actual={paso.numero}
          />
        )}
      </View>

      <ScrollView
        key={clave}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: lateral + espaciado.sm,
          paddingBottom: todoSeMueve ? 0 : espaciado.lg,
        }}
      >
        <Animated.View
          onLayout={({ nativeEvent }) => setAltoDelTexto(nativeEvent.layout.height)}
          style={{
            opacity: aparece,
            alignSelf: 'center',
            width: '100%',
            maxWidth: ANCHO_MAXIMO_LECTURA,
            paddingTop: Math.max(espaciado.xl, libre * 0.22),
            alignItems: 'center',
            gap: espaciado.md,
          }}
        >
          {children}
        </Animated.View>
        {todoSeMueve ? pie : null}
      </ScrollView>

      {todoSeMueve ? null : pie}
    </View>
  );
}

/** Lo que se dice en grande, y debajo cómo empezar. Ya traducidos por quien llama. */
export function Frase({
  titulo,
  texto,
}: {
  readonly titulo: string;
  readonly texto?: string | undefined;
}) {
  const { escena } = useTema();
  return (
    <>
      <Texto
        nivel="tituloPrincipal"
        serif
        accessibilityRole="header"
        // Se cambia de frase sin cambiar de pantalla: el lector tiene que decirla.
        accessibilityLiveRegion="polite"
        style={{ textAlign: 'center' }}
      >
        {titulo}
      </Texto>
      {texto === undefined ? null : (
        <Texto
          nivel="lectura"
          serif
          style={{ textAlign: 'center', maxWidth: 320, color: escena.sobreSecundario }}
        >
          {texto}
        </Texto>
      )}
    </>
  );
}
