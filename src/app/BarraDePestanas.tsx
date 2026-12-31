// La barra de abajo: dos pestañas, el «+» para empezar algo y otras dos.
//
// Cuatro y no cinco: con el «+» eran seis cosas en una línea, y se veían apretadas. El
// acompañante se abre desde Inicio.
//
// Flota: separada del borde y redonda, con el contenido pasando por detrás. Mientras se
// escribe no sale; ahí se guarda o se cierra.
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { BlurView } from 'expo-blur';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icono, type NombreIcono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Relleno } from '@shared/components/Relleno';
import { Texto } from '@shared/components/Texto';
import type { PestanasParamList } from '@shared/navigation/tipos';
import { elMarco, useEstadoMarco } from '@shared/state/estadoMarco';
import { BARRA_PESTANAS, separacionDeLaBarra } from '@shared/theme/dimensiones';
import { useTema } from '@shared/theme/ProveedorTema';

import { MenuCrear, type DelMenu } from './MenuCrear';

type NombreDePestana = keyof PestanasParamList;

/** El de siempre y el de la que está abierta: la forma lo dice sin depender del color. */
const ICONOS: Readonly<Record<NombreDePestana, readonly [NombreIcono, NombreIcono]>> = {
  Inicio: ['inicio', 'inicioLleno'],
  Agenda: ['calendario', 'agendaLleno'],
  Biblia: ['biblia', 'bibliaLleno'],
  Oracion: ['oracion', 'oracionLleno'],
};

/** Las que van antes del «+». Las mismas que detrás: el botón queda en el centro. */
const A_LA_IZQUIERDA = 2;
/** Cinco cosas en una línea: más grande quedarían cortadas, y el dibujo ya dice cuál es cada una. */
const LETRA_MAXIMA = 1.15;

export interface PropsBarraDePestanas extends BottomTabBarProps {
  /** Se ha elegido empezar algo, y desde qué pestaña. */
  readonly alCrear: (que: DelMenu, desde: NombreDePestana) => void;
}

export function BarraDePestanas({ state, descriptors, navigation, alCrear }: PropsBarraDePestanas) {
  const { t } = useTranslation();
  const { colores, radios } = useTema();
  const margenes = useSafeAreaInsets();
  const oculta = useEstadoMarco((estado) => elMarco(estado)?.sinPestanas ?? false);
  const [creando, setCreando] = useState(false);
  if (oculta) return null;

  const bottom = separacionDeLaBarra(margenes.bottom);
  const actual = state.routes[state.index]?.name as NombreDePestana;

  const pestanas = state.routes.map((ruta, i) => {
    const abierta = i === state.index;
    const nombre = descriptors[ruta.key]?.options.title ?? ruta.name;
    return (
      <Pestana
        key={ruta.key}
        nombre={nombre}
        iconos={ICONOS[ruta.name as NombreDePestana]}
        abierta={abierta && !creando}
        alPulsar={() => {
          setCreando(false);
          const { defaultPrevented } = navigation.emit({
            type: 'tabPress',
            target: ruta.key,
            canPreventDefault: true,
          });
          if (abierta || defaultPrevented) return;
          navigation.navigate(ruta.name, ruta.params);
        }}
      />
    );
  });

  return (
    <View style={[StyleSheet.absoluteFill, styles.capa]}>
      {creando ? (
        <MenuCrear
          alCerrar={() => setCreando(false)}
          alElegir={(que) => {
            setCreando(false);
            alCrear(que, actual);
          }}
          abajo={bottom + BARRA_PESTANAS.alto}
        />
      ) : null}
      <View
        accessibilityRole="tablist"
        style={[
          styles.barra,
          {
            bottom,
            borderRadius: radios.completo,
            boxShadow: colores.sombraFlotante,
          },
        ]}
      >
        <CristalDeLaBarra />
        <View style={styles.lado}>{pestanas.slice(0, A_LA_IZQUIERDA)}</View>
        <Pulsable
          onPress={() => setCreando(!creando)}
          accessibilityLabel={t(creando ? 'comun.cerrar' : 'crear.abrir')}
          accessibilityState={{ expanded: creando }}
          estiloInterior={[
            styles.crear,
            { borderRadius: radios.completo, boxShadow: colores.botones.azul.sombra },
          ]}
        >
          <Relleno color="azul" />
          <Icono
            nombre={creando ? 'cerrar' : 'anadir'}
            color={colores.botones.azul.texto}
            tamano={24}
          />
        </Pulsable>
        <View style={styles.lado}>{pestanas.slice(A_LA_IZQUIERDA)}</View>
      </View>
    </View>
  );
}

interface PropsPestana {
  readonly nombre: string;
  readonly iconos: readonly [NombreIcono, NombreIcono];
  readonly abierta: boolean;
  readonly alPulsar: () => void;
}

function Pestana({ nombre, iconos, abierta, alPulsar }: PropsPestana) {
  const { colores, radios } = useTema();
  const color = abierta ? colores.acento : colores.textoPrincipal;
  return (
    <Pulsable
      onPress={alPulsar}
      accessibilityRole="tab"
      accessibilityLabel={nombre}
      accessibilityState={{ selected: abierta }}
      estilo={styles.sitio}
      estiloInterior={[
        styles.pestana,
        {
          borderRadius: radios.completo,
          backgroundColor: abierta ? colores.barraActiva : 'transparent',
        },
      ]}
    >
      <Icono nombre={iconos[abierta ? 1 : 0]} color={color} tamano={23} />
      <Texto
        nivel="pie"
        maxFontSizeMultiplier={LETRA_MAXIMA}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.8}
        style={[styles.rotulo, { color }]}
      >
        {nombre}
      </Texto>
    </Pulsable>
  );
}

/** El cristal va aparte porque recortarlo recortaría la sombra. */
function CristalDeLaBarra() {
  const { colores, cristal, esOscuro, radios } = useTema();
  return (
    <BlurView
      intensity={cristal.intensidadDesenfoque * 2}
      tint={esOscuro ? 'dark' : 'light'}
      style={[
        StyleSheet.absoluteFill,
        styles.cristal,
        { borderRadius: radios.completo, borderColor: colores.barraBorde },
      ]}
    >
      {/* El color va delante del desenfoque: detrás, un botón azul que pasara
          por debajo se comería los rótulos. En Android no hay desenfoque, y el
          texto de detrás se leería entre ellos: ahí el cristal es más denso. */}
      <View
        style={[
          StyleSheet.absoluteFill,
          {
            backgroundColor: Platform.OS === 'android' ? colores.barraNitida : colores.barra,
          },
        ]}
      />
    </BlurView>
  );
}

const styles = StyleSheet.create({
  // Ocupa la pantalla para que el menú quepa, y deja pasar lo que se toque fuera.
  capa: { alignItems: 'center', pointerEvents: 'box-none' },
  barra: {
    position: 'absolute',
    left: BARRA_PESTANAS.margenLateral,
    right: BARRA_PESTANAS.margenLateral,
    height: BARRA_PESTANAS.alto,
    // En una tableta no se estira: las pestañas quedarían a un palmo unas de otras.
    maxWidth: BARRA_PESTANAS.anchoMaximo,
    marginHorizontal: 'auto',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 5,
  },
  lado: { flex: 1, flexDirection: 'row' },
  cristal: { borderWidth: 1, overflow: 'hidden' },
  crear: {
    width: 50,
    height: 50,
    marginHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sitio: { flex: 1 },
  pestana: {
    height: BARRA_PESTANAS.alto - 10,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  rotulo: { fontSize: 11.5, lineHeight: 15, fontWeight: '600', textAlign: 'center' },
});
