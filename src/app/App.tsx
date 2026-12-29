// Componente raíz. Solo monta proveedores: no contiene lógica de negocio ni
// consulta datos.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { NavigationBar } from 'expo-navigation-bar';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useMemo } from 'react';
import { I18nextProvider } from 'react-i18next';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { inicializarI18n } from '@shared/i18n';
import { elMarco, useEstadoMarco } from '@shared/state/estadoMarco';
import { ProveedorTema, useTema } from '@shared/theme/ProveedorTema';

import { Arranque } from './Arranque';

const i18n = inicializarI18n();

// La imagen de arranque espera a que haya algo dibujado. Sola se retira en cuanto
// arranca la parte nativa, y se ve un instante la ventana vacía, en gris.
void SplashScreen.preventAutoHideAsync();

function crearClienteConsultas(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // Offline-first: los datos locales se muestran de inmediato y la red
        // solo refresca. Nunca se bloquea al usuario esperando al servidor.
        networkMode: 'offlineFirst',
        staleTime: 60_000,
        retry: 2,
        refetchOnWindowFocus: false,
      },
      mutations: {
        networkMode: 'offlineFirst',
      },
    },
  });
}

/**
 * La hora de arriba y los botones de Android de abajo, legibles sobre lo que tengan debajo.
 *
 * Lo decide la pantalla que se ve: sobre una cabecera azul van en blanco, y sobre una
 * dorada, en negro. Mientras no hay ninguna, el tema elegido.
 */
function BarrasDelSistema() {
  const marco = useEstadoMarco(elMarco);
  // En las dos es el color de lo que se dibuja, no el del fondo. Los tipos de
  // `expo-navigation-bar` dicen lo contrario; su código, esto.
  const delTema = useTema().esOscuro ? 'light' : 'dark';
  return (
    <>
      <StatusBar style={marco?.arriba ?? delTema} />
      <NavigationBar style={marco?.abajo ?? delTema} />
    </>
  );
}

export default function App() {
  const clienteConsultas = useMemo(crearClienteConsultas, []);

  return (
    <SafeAreaProvider>
      <I18nextProvider i18n={i18n}>
        <QueryClientProvider client={clienteConsultas}>
          <ProveedorTema>
            <BarrasDelSistema />
            <View style={{ flex: 1 }} onLayout={() => SplashScreen.hide()}>
              <Arranque />
            </View>
          </ProveedorTema>
        </QueryClientProvider>
      </I18nextProvider>
    </SafeAreaProvider>
  );
}
