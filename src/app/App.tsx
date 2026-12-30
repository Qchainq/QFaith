// Componente raíz. Solo monta proveedores: no contiene lógica de negocio ni
// consulta datos.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import * as SplashScreen from 'expo-splash-screen';
import { useMemo, type ReactNode } from 'react';
import { I18nextProvider } from 'react-i18next';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { inicializarI18n } from '@shared/i18n';
import { ProveedorTema, useTema } from '@shared/theme/ProveedorTema';

import { Arranque } from './Arranque';
import { BarrasDelSistema } from './BarrasDelSistema';
import { RescateDeRaiz } from './Rescate';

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
 * Lo que hay detrás de todas las pantallas. Entre una que se quita y otra que todavía no
 * está dibujada se ve esto, y sin color sería la ventana de Android: un fogonazo blanco.
 */
function Fondo({ children }: { readonly children: ReactNode }) {
  const { colores } = useTema();
  return (
    <View style={{ flex: 1, backgroundColor: colores.fondo }} onLayout={() => SplashScreen.hide()}>
      {children}
    </View>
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
            {/* La red va dentro del fondo: es él quien quita la imagen de arranque. */}
            <Fondo>
              <RescateDeRaiz>
                <Arranque />
              </RescateDeRaiz>
            </Fondo>
          </ProveedorTema>
        </QueryClientProvider>
      </I18nextProvider>
    </SafeAreaProvider>
  );
}
