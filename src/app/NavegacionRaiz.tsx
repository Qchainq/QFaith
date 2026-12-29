// Esqueleto de navegación: cinco pestañas inferiores con barra de cristal.
// Las pantallas de cada módulo se desarrollan en la Fase 2; aquí queda
// establecida la estructura que deben respetar.
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import {
  DarkTheme,
  DefaultTheme,
  NavigationContainer,
  useNavigationContainerRef,
  type NavigationProp,
} from '@react-navigation/native';
import {
  createNativeStackNavigator,
  type NativeStackNavigationProp,
} from '@react-navigation/native-stack';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BlurView } from 'expo-blur';
import { Platform, StyleSheet, View, type ColorValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Renglon } from '@modules/agenda/models/renglon';
import { AgendaContenedor } from '@modules/agenda/screens/AgendaContenedor';
import { CLAVE_NUEVO, type Pendiente } from '@modules/borradores/models/borrador';
import { PantallaBiblia } from '@modules/biblia/screens/PantallaBiblia';
import type { Destino } from '@modules/busqueda/models/busqueda';
import { BusquedaContenedor } from '@modules/busqueda/screens/BusquedaContenedor';
import { claveDeLugar, claveSinTraduccion } from '@modules/biblia/models/biblia';
import { DiarioContenedor } from '@modules/diario/screens/DiarioContenedor';
import { BibliotecaContenedor } from '@modules/biblioteca-vida/screens/BibliotecaContenedor';
import { HabitosContenedor } from '@modules/habitos/screens/HabitosContenedor';
import { IaContenedor } from '@modules/ia/screens/IaContenedor';
import { IglesiaContenedor } from '@modules/iglesia/screens/IglesiaContenedor';
import { InicioContenedor } from '@modules/inicio/screens/InicioContenedor';
import type { Acceso } from '@modules/inicio/screens/PantallaInicio';
import type { AvisoPorAbrir } from '@modules/notificaciones/hooks/useAvisoTocado';
import { MemorialContenedor } from '@modules/memorial/screens/MemorialContenedor';
import { PantallaOracion } from '@modules/oracion/screens/PantallaOracion';
import {
  PerfilContenedor,
  type PropsPerfilContenedor,
} from '@modules/perfil/screens/PerfilContenedor';
import { PlanesContenedor } from '@modules/planes/screens/PlanesContenedor';
import { PulsoContenedor } from '@modules/pulso/screens/PulsoContenedor';
import { claveDeAccion } from '@modules/sermones/models/sermon';
import { SermonesContenedor } from '@modules/sermones/screens/SermonesContenedor';
import { PorDecidirContenedor } from '@modules/sincronizacion/screens/PorDecidirContenedor';
import { useAnalitica } from '@modules/analitica/services/contextoAnalitica';
import { pantallaDeRuta } from '@modules/analitica/use-cases/pantallaDeRuta';
import { Icono, type NombreIcono } from '@shared/components/Icono';
import type { AvisoTocado } from '@shared/services/notificaciones/aperturaDeNotificacion';
import { ProveedorVolver } from '@shared/navigation/volver';
import { BARRA_PESTANAS, separacionDeLaBarra } from '@shared/theme/dimensiones';
import { useTema } from '@shared/theme/ProveedorTema';
import type { InicioParamList, PestanasParamList, PorSeguir } from '@shared/navigation/tipos';
import type { Referencia } from '@shared/services/contenido/referencia';

const Pestanas = createBottomTabNavigator<PestanasParamList>();
const PilaInicio = createNativeStackNavigator<InicioParamList>();

const iconoDe = (nombre: NombreIcono) =>
  function IconoDePestana({
    color,
    focused,
  }: {
    readonly color: ColorValue;
    readonly focused: boolean;
  }) {
    const tema = useTema();
    return (
      // La mancha dice cuál está abierta sin depender solo del color del icono.
      <View
        style={[
          styles.icono,
          {
            borderRadius: tema.radios.completo,
            backgroundColor: focused ? tema.colores.tintes.acento.fondo : 'transparent',
          },
        ]}
      >
        <Icono nombre={nombre} color={color} tamano={21} />
      </View>
    );
  };

/** El cristal de la barra. Va aparte porque recortarlo recortaría la sombra. */
function CristalDeLaBarra() {
  const tema = useTema();
  return (
    <BlurView
      intensity={tema.cristal.intensidadDesenfoque * 2}
      tint={tema.esOscuro ? 'dark' : 'light'}
      style={[
        StyleSheet.absoluteFill,
        styles.cristal,
        {
          borderRadius: BARRA_PESTANAS.alto / 2,
          borderColor: tema.colores.cristalBorde,
        },
      ]}
    >
      {/* El color va delante del desenfoque: detrás, un botón azul que pasara
          por debajo se comería los rótulos. En Android no hay desenfoque, y el
          texto de detrás se leería entre ellos: ahí el cristal es más denso. */}
      <View
        style={[
          StyleSheet.absoluteFill,
          {
            backgroundColor:
              Platform.OS === 'android'
                ? tema.colores.cristalBarraNitido
                : tema.colores.cristalBarra,
          },
        ]}
      />
    </BlurView>
  );
}

// Fuera del componente: creados al pintar, serían otros en cada repintado y la
// barra los montaría de nuevo.
const ICONOS = {
  inicio: iconoDe('inicio'),
  agenda: iconoDe('calendario'),
  biblia: iconoDe('biblia'),
  oracion: iconoDe('oracion'),
  perfil: iconoDe('perfil'),
} as const;

/** Qué pantalla abre cada acceso de la portada. */
const RUTAS = {
  diario: 'Diario',
  ia: 'IA',
  habitos: 'Habitos',
  memorial: 'Memorial',
  biblioteca: 'Biblioteca',
  planes: 'Planes',
  sermones: 'Sermones',
  iglesia: 'Iglesia',
} as const satisfies Record<Acceso, keyof InicioParamList>;

/** Las pestañas, desde algo que cuelga de Inicio. */
const pestanasDe = (navegacion: Pick<NativeStackNavigationProp<InicioParamList>, 'getParent'>) =>
  navegacion.getParent<NavigationProp<PestanasParamList>>();

/** Lleva a donde vive un registro, con él ya abierto. */
function abrirEnSuModulo(
  navegacion: NativeStackNavigationProp<InicioParamList>,
  { tipo, clave }: Pendiente,
  como: Omit<PorSeguir, 'clave'> = {},
): void {
  const parametros = { porSeguir: { clave, ...como } };
  // Agenda, Oración y Biblia son pestañas, no cuelgan de Inicio.
  const pestanas = pestanasDe(navegacion);
  switch (tipo) {
    case 'agenda_items':
      pestanas?.navigate('Agenda', parametros);
      return;
    case 'prayers':
      pestanas?.navigate('Oracion', parametros);
      return;
    case 'bible_notes':
      pestanas?.navigate('Biblia', parametros);
      return;
    case 'journal_entries':
      navegacion.navigate('Diario', parametros);
      return;
    case 'memorials':
      navegacion.navigate('Memorial', parametros);
      return;
    case 'sermon_notes':
      navegacion.navigate('Sermones', parametros);
      return;
    case 'reading_progress':
      navegacion.navigate('Planes', parametros);
      return;
    case 'spiritual_pulses':
      navegacion.navigate('Pulso', parametros);
      return;
    case 'habits':
      navegacion.navigate('Habitos', parametros);
      return;
    case 'sermon_actions':
      navegacion.navigate('Sermones', parametros);
  }
}

/** Abre algo de otro módulo. Al cerrarlo se vuelve a donde se estaba, que sigue igual. */
function abrirDesdeAqui(
  navegacion: NativeStackNavigationProp<InicioParamList>,
  destino: Destino,
): void {
  switch (destino.a) {
    case 'modulo':
      navegacion.navigate(RUTAS[destino.modulo]);
      return;
    case 'registro':
      abrirEnSuModulo(navegacion, destino, { regresar: true });
      return;
    case 'pasaje': {
      const { traduccionId, libro, capitulo, versiculo } = destino;
      abrirEnSuModulo(
        navegacion,
        {
          tipo: 'bible_notes',
          clave: claveDeLugar({ traduccionId, libro, capitulo }),
        },
        { regresar: true, ...(versiculo === null ? {} : { versiculo }) },
      );
    }
  }
}

/** Lee un pasaje que se cita fuera de la Biblia, en la traducción que se esté usando. */
function leerPasaje(
  pestanas: Pick<NavigationProp<PestanasParamList>, 'navigate'> | undefined,
  { libro, capitulo, versiculoInicio }: Referencia,
  volverA?: 'Oracion',
): void {
  pestanas?.navigate('Biblia', {
    porSeguir: {
      clave: claveSinTraduccion({ libro, capitulo }),
      regresar: true,
      ...(versiculoInicio === null ? {} : { versiculo: versiculoInicio }),
    },
    ...(volverA === undefined ? {} : { volverA }),
  });
}

/** Desde qué pestaña se abrió algo que vive en la de Inicio, si no fue desde ella. */
function deDondeVino(
  parametros: InicioParamList[keyof InicioParamList],
): 'Biblia' | 'Agenda' | undefined {
  return parametros !== undefined && 'volverA' in parametros ? parametros.volverA : undefined;
}

/** Cierra lo que hay abierto encima de la portada, y vuelve a donde se estaba. */
function cerrar(
  navegacion: Pick<NativeStackNavigationProp<InicioParamList>, 'goBack' | 'getParent'>,
  parametros: InicioParamList[keyof InicioParamList],
): void {
  const pestana = deDondeVino(parametros);
  // Primero se cierra: Inicio queda como estaba.
  navegacion.goBack();
  if (pestana !== undefined) pestanasDe(navegacion)?.navigate(pestana, undefined);
}

/** Abre algo del día en el sitio donde vive. Al cerrarlo se vuelve a la pestaña de antes. */
function abrirDelDia(
  navegar: NavigationProp<PestanasParamList>['navigate'],
  { de, id }: Pick<Renglon, 'de' | 'id'>,
  desdeLaAgenda: boolean,
): void {
  const volverA = desdeLaAgenda ? { volverA: 'Agenda' as const } : {};
  const porSeguir = (clave: string) => ({ porSeguir: { clave, regresar: true as const } });
  switch (de) {
    case 'cita':
    case 'tarea':
      navegar('Agenda', porSeguir(id));
      return;
    case 'oracion':
      navegar('Oracion', { ...porSeguir(id), ...volverA });
      return;
    case 'habito':
      navegar('Inicio', {
        screen: 'Habitos',
        params: { ...porSeguir(id), ver: true, ...volverA },
      });
      return;
    case 'sermon':
      navegar('Inicio', {
        screen: 'Sermones',
        params: { ...porSeguir(claveDeAccion(id)), ...volverA },
      });
      return;
    case 'iglesia':
      navegar('Inicio', { screen: 'Iglesia', params: volverA });
  }
}

/**
 * Lleva a donde señalaba un aviso. Debajo queda la portada, para poder volver.
 *
 * Va encima de lo que hubiera abierto en Inicio, sin cerrarlo: puede haber algo a
 * medio escribir.
 */
function abrirAviso(
  navegar: NavigationProp<PestanasParamList>['navigate'],
  { ruta, entidadId }: AvisoTocado,
): void {
  switch (ruta) {
    case 'Inicio':
    case 'Perfil':
    case 'Biblia':
      navegar(ruta);
      return;
    case 'Oracion':
    case 'Agenda':
      navegar(ruta, { porSeguir: { clave: entidadId } });
      return;
    case 'Sermones':
      navegar('Inicio', {
        screen: ruta,
        params: { porSeguir: { clave: claveDeAccion(entidadId) } },
      });
      return;
    case 'Habitos':
      navegar('Inicio', {
        screen: ruta,
        params: { delAviso: entidadId },
      });
      return;
    default:
      navegar('Inicio', { screen: ruta });
  }
}

/**
 * Pila de la pestaña Inicio. Los módulos secundarios cuelgan de aquí, nunca a
 * más de tres niveles de profundidad (Documento 10).
 */
function NavegacionInicio() {
  const { t } = useTranslation();
  return (
    <PilaInicio.Navigator
      // Todo lo que cuelga de la portada se puede cerrar (Documento 10: «nunca
      // dejar al usuario sin una forma clara de regresar»).
      screenLayout={({ children, route, navigation }) =>
        route.name === 'Portada' ? (
          children
        ) : (
          <ProveedorVolver alVolver={() => cerrar(navigation, route.params)}>
            {children}
          </ProveedorVolver>
        )
      }
      // Deslizar deja en la portada, y desde otra pestaña no se estaba en ella.
      screenOptions={({ route }) => ({ gestureEnabled: deDondeVino(route.params) === undefined })}
    >
      <PilaInicio.Screen name="Portada" options={{ headerShown: false }}>
        {({ navigation }) => (
          <InicioContenedor
            alAbrirDelDia={(renglon) => {
              const pestanas = pestanasDe(navigation);
              if (pestanas !== undefined) abrirDelDia(pestanas.navigate, renglon, false);
            }}
            alVerAgenda={() => pestanasDe(navigation)?.navigate('Agenda')}
            alApuntar={() =>
              pestanasDe(navigation)?.navigate('Agenda', {
                porSeguir: { clave: CLAVE_NUEVO, regresar: true },
              })
            }
            alAbrirPorDecidir={() => navigation.navigate('PorDecidir')}
            alAbrirPulso={() => navigation.navigate('Pulso')}
            alBuscar={() => navigation.navigate('Busqueda')}
            alAbrir={(acceso) => navigation.navigate(RUTAS[acceso])}
            alSeguir={(pendiente) => abrirEnSuModulo(navigation, pendiente)}
            alLeer={({ lugar, versiculo }) =>
              abrirDesdeAqui(navigation, { a: 'pasaje', ...lugar, versiculo })
            }
          />
        )}
      </PilaInicio.Screen>
      <PilaInicio.Screen
        name="Busqueda"
        options={{ title: t('busqueda.titulo'), headerShown: false }}
      >
        {({ navigation }) => (
          <BusquedaContenedor alAbrir={(destino) => abrirDesdeAqui(navigation, destino)} />
        )}
      </PilaInicio.Screen>
      <PilaInicio.Screen name="Diario" options={{ title: t('diario.titulo'), headerShown: false }}>
        {({ route, navigation }) => (
          <DiarioContenedor
            porSeguir={route.params?.porSeguir}
            alRegresar={() => navigation.goBack()}
            alBuscar={() => navigation.navigate('Busqueda')}
            alAbrirSermon={(clave) =>
              navigation.navigate(
                'Sermones',
                clave === null ? undefined : { porSeguir: { clave, regresar: true } },
              )
            }
          />
        )}
      </PilaInicio.Screen>
      <PilaInicio.Screen
        name="Habitos"
        options={{ title: t('habitos.titulo'), headerShown: false }}
      >
        {({ route, navigation }) => (
          <HabitosContenedor
            {...route.params}
            alRegresar={() => cerrar(navigation, route.params)}
            alAbrirBiblia={() => pestanasDe(navigation)?.navigate('Biblia')}
          />
        )}
      </PilaInicio.Screen>
      <PilaInicio.Screen
        name="Biblioteca"
        component={BibliotecaContenedor}
        options={{ title: t('biblioteca.titulo'), headerShown: false }}
      />
      <PilaInicio.Screen
        name="Memorial"
        options={{ title: t('memorial.titulo'), headerShown: false }}
      >
        {({ route, navigation }) => (
          <MemorialContenedor
            porSeguir={route.params?.porSeguir}
            alRegresar={() => navigation.goBack()}
          />
        )}
      </PilaInicio.Screen>
      <PilaInicio.Screen
        name="Iglesia"
        component={IglesiaContenedor}
        options={{ title: t('iglesia.titulo'), headerShown: false }}
      />
      <PilaInicio.Screen
        name="Sermones"
        options={{ title: t('sermones.titulo'), headerShown: false }}
      >
        {({ route, navigation }) => (
          <SermonesContenedor
            porSeguir={route.params?.porSeguir}
            alRegresar={() => cerrar(navigation, route.params)}
            alLeer={(pasaje) => leerPasaje(pestanasDe(navigation), pasaje)}
          />
        )}
      </PilaInicio.Screen>
      <PilaInicio.Screen name="Pulso" options={{ title: t('pulso.titulo'), headerShown: false }}>
        {({ route }) => <PulsoContenedor porSeguir={route.params?.porSeguir} />}
      </PilaInicio.Screen>
      <PilaInicio.Screen name="Planes" options={{ title: t('planes.titulo'), headerShown: false }}>
        {({ route, navigation }) => (
          <PlanesContenedor
            porSeguir={route.params?.porSeguir}
            alRegresar={() => navigation.goBack()}
            alLeer={(pasaje) => leerPasaje(pestanasDe(navigation), pasaje)}
          />
        )}
      </PilaInicio.Screen>
      <PilaInicio.Screen
        name="IA"
        component={IaContenedor}
        options={{ title: t('ia.titulo'), headerShown: false }}
      />
      <PilaInicio.Screen
        name="PorDecidir"
        component={PorDecidirContenedor}
        options={{ title: t('porDecidir.titulo'), headerShown: false }}
      />
    </PilaInicio.Navigator>
  );
}

export interface PropsNavegacionRaiz {
  /** Cerrar sesión vive en el arranque: es quien descarta las claves. */
  readonly alCerrarSesion?: () => void;
  readonly alCambiarContrasena: PropsPerfilContenedor['alCambiarContrasena'];
  readonly cambioDeCorreo: PropsPerfilContenedor['cambioDeCorreo'];
  /** El aviso que se ha tocado, cuando ya se puede abrir. */
  readonly avisoPorAbrir: AvisoPorAbrir;
}

export function NavegacionRaiz({
  alCerrarSesion,
  alCambiarContrasena,
  cambioDeCorreo,
  avisoPorAbrir: { tocado, alAbrirlo },
}: PropsNavegacionRaiz) {
  const tema = useTema();
  const { t } = useTranslation();
  const analitica = useAnalitica();
  const margenes = useSafeAreaInsets();
  const navegacion = useNavigationContainerRef<PestanasParamList>();
  const [montada, setMontada] = useState(false);

  useEffect(() => {
    if (tocado === null || !montada) return;
    alAbrirlo();
    abrirAviso(navegacion.navigate, tocado);
  }, [tocado, montada, alAbrirlo, navegacion]);

  /**
   * Cuenta la pantalla abierta.
   *
   * Aquí y en ningún otro sitio: es el único punto por el que pasan todas las
   * navegaciones, y repartirlo por las pantallas acabaría con unas contadas y
   * otras no. Se manda **el nombre de la pantalla y nada más** —lo que el
   * Documento 14 llama «pantallas abiertas de forma agregada»—; una ruta que
   * no esté en la tabla no se cuenta, que es el valor seguro.
   */
  const contarPantalla = () => {
    const pantalla = pantallaDeRuta(navegacion.getCurrentRoute()?.name);
    if (pantalla === null || analitica === null) return;
    void analitica.registrar({ tipo: 'pantalla.abierta', pantalla });
  };

  const temaNavegacion = {
    ...(tema.esOscuro ? DarkTheme : DefaultTheme),
    colors: {
      ...(tema.esOscuro ? DarkTheme : DefaultTheme).colors,
      background: tema.colores.fondo,
      card: tema.colores.fondoElevado,
      text: tema.colores.textoPrincipal,
      primary: tema.colores.acento,
      border: tema.colores.separador,
    },
  };

  return (
    <NavigationContainer
      ref={navegacion}
      theme={temaNavegacion}
      onReady={() => setMontada(true)}
      onStateChange={contarPantalla}
    >
      <Pestanas.Navigator
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: tema.colores.acento,
          tabBarInactiveTintColor: tema.colores.textoTenue,
          tabBarBackground: CristalDeLaBarra,
          tabBarItemStyle: styles.pestana,
          tabBarLabelStyle: [styles.rotulo, { fontFamily: tema.tipografia.familias.texto }],
          tabBarStyle: [
            styles.barra,
            {
              bottom: separacionDeLaBarra(margenes.bottom),
              borderRadius: BARRA_PESTANAS.alto / 2,
              boxShadow: tema.colores.sombraFlotante,
            },
          ],
        }}
      >
        <Pestanas.Screen
          name="Inicio"
          component={NavegacionInicio}
          options={{ title: t('navegacion.inicio'), tabBarIcon: ICONOS.inicio }}
        />
        <Pestanas.Screen
          name="Agenda"
          options={{ title: t('navegacion.agenda'), tabBarIcon: ICONOS.agenda }}
        >
          {({ route, navigation }) => (
            <AgendaContenedor
              porSeguir={route.params?.porSeguir}
              alRegresar={() => navigation.navigate('Inicio')}
              alBuscar={() =>
                navigation.navigate('Inicio', {
                  screen: 'Busqueda',
                  params: { volverA: 'Agenda' },
                })
              }
              alAbrirFuera={(renglon) => abrirDelDia(navigation.navigate, renglon, true)}
            />
          )}
        </Pestanas.Screen>
        <Pestanas.Screen
          name="Biblia"
          options={{ title: t('navegacion.biblia'), tabBarIcon: ICONOS.biblia }}
        >
          {({ route, navigation }) => (
            <PantallaBiblia
              porSeguir={route.params?.porSeguir}
              alRegresar={() => navigation.navigate(route.params?.volverA ?? 'Inicio')}
              alBuscar={() =>
                navigation.navigate('Inicio', {
                  screen: 'Busqueda',
                  params: { volverA: 'Biblia' },
                })
              }
            />
          )}
        </Pestanas.Screen>
        <Pestanas.Screen
          name="Oracion"
          options={{ title: t('navegacion.oracion'), tabBarIcon: ICONOS.oracion }}
        >
          {({ route, navigation }) => (
            <PantallaOracion
              porSeguir={route.params?.porSeguir}
              alRegresar={() => navigation.navigate(route.params?.volverA ?? 'Inicio')}
              alLeer={(pasaje) => leerPasaje(navigation, pasaje, 'Oracion')}
            />
          )}
        </Pestanas.Screen>
        <Pestanas.Screen
          name="Perfil"
          options={{ title: t('navegacion.perfil'), tabBarIcon: ICONOS.perfil }}
        >
          {() => (
            <PerfilContenedor
              alCambiarContrasena={alCambiarContrasena}
              cambioDeCorreo={cambioDeCorreo}
              {...(alCerrarSesion === undefined ? {} : { alCerrarSesion })}
            />
          )}
        </Pestanas.Screen>
      </Pestanas.Navigator>
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  // Flota: separada del borde y redonda, con el contenido pasando por detrás.
  barra: {
    position: 'absolute',
    // `start` y `end`, no `left` y `right`: React Navigation los pone a cero y en
    // un teléfono ganan ellos. En el navegador no, y por eso allí no se veía.
    start: BARRA_PESTANAS.margenLateral,
    end: BARRA_PESTANAS.margenLateral,
    // La sombra es la nuestra. La suya, en Android, sale gris y por debajo.
    elevation: 0,
    height: BARRA_PESTANAS.alto,
    // La franja del sistema ya queda por debajo de la barra, no dentro.
    paddingBottom: 0,
    paddingHorizontal: 6,
    borderTopWidth: 0,
  },
  cristal: { borderWidth: 1, overflow: 'hidden' },
  pestana: { paddingVertical: 6 },
  icono: { width: 48, height: 30, alignItems: 'center', justifyContent: 'center' },
  rotulo: { fontSize: 11, fontWeight: '600', marginTop: 2 },
});
