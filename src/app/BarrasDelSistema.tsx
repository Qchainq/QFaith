// La hora de arriba y los botones de Android de abajo, legibles sobre lo que tengan debajo.
//
// Lo decide la pantalla que se ve: sobre una cabecera azul van en blanco, y sobre una
// dorada, en negro. Mientras no hay ninguna, el tema elegido.
import { requireOptionalNativeModule } from 'expo';
import { NavigationBar } from 'expo-navigation-bar';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { elMarco, useEstadoMarco } from '@shared/state/estadoMarco';
import { useTema } from '@shared/theme/ProveedorTema';

/** Android 11 no atiende a `StatusBar`. El porqué, en `modules/barra-de-arriba`. */
const barraDeArriba = () =>
  Platform.OS === 'android' && Platform.Version === 30
    ? requireOptionalNativeModule<{ ponerOscura: (oscura: boolean) => Promise<void> }>(
        'BarraDeArriba',
      )
    : null;

export function BarrasDelSistema() {
  const marco = useEstadoMarco(elMarco);
  // En las dos es el color de lo que se dibuja, no el del fondo. Los tipos de
  // `expo-navigation-bar` dicen lo contrario; su código, esto.
  const delTema = useTema().esOscuro ? 'light' : 'dark';
  const arriba = marco?.arriba ?? delTema;

  useEffect(() => {
    // Es solo el color de la hora: si no se puede, se queda como estaba.
    void barraDeArriba()
      ?.ponerOscura(arriba === 'dark')
      .catch(() => undefined);
  }, [arriba]);

  return (
    <>
      <StatusBar style={arriba} />
      <NavigationBar style={marco?.abajo ?? delTema} />
    </>
  );
}
