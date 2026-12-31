// Dentro de la navegación de verdad, que es quien para una salida si queda algo por guardar.
import { createNavigationContainerRef, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { conCuenta, pulsar } from '@modules/biblia/__tests__/pestanaBiblia';
import es from '@shared/i18n/locales/es.json';
import { ProveedorVolver } from '@shared/navigation/volver';
import { renderizar } from '@shared/testing/renderizar';

import { ReflexionContenedor } from '../screens/ReflexionContenedor';
import { DE_JUAN, HOY, lasEntradas, losBorradores } from './cuentaDeReflexion';

jest.mock('@shared/services/supabase/rest', () =>
  jest.requireActual('@modules/biblia/__tests__/servidorDeBiblias'),
);

type Rutas = { readonly Portada: undefined; readonly Reflexion: undefined };
const Pila = createNativeStackNavigator<Rutas>();
const { aplica } = es.reflexion.pasaje.preguntas;

async function abrirla(): Promise<void> {
  const navegacion = createNavigationContainerRef<Rutas>();
  renderizar(
    conCuenta(
      <NavigationContainer ref={navegacion}>
        <Pila.Navigator screenOptions={{ headerShown: false }}>
          <Pila.Screen name="Portada">{() => <Text>La portada</Text>}</Pila.Screen>
          <Pila.Screen name="Reflexion">
            {({ navigation }) => (
              <ProveedorVolver alVolver={navigation.goBack}>
                <ReflexionContenedor que={DE_JUAN} hoy={HOY} alTerminar={navigation.goBack} />
              </ProveedorVolver>
            )}
          </Pila.Screen>
        </Pila.Navigator>
      </NavigationContainer>,
    ),
  );
  await screen.findByText('La portada');
  await act(async () => navegacion.navigate('Reflexion'));
  const campo = await screen.findByLabelText(aplica);
  await act(async () => void fireEvent.changeText(campo, 'Hoy pregunto yo.'));
}

it('después de guardar se sale sin preguntar por lo que ya está guardado', async () => {
  await abrirla();
  await pulsar(es.comun.guardar);
  expect(await screen.findByText('La portada')).toBeOnTheScreen();
  expect(screen.queryByText(es.salida.titulo)).toBeNull();
  expect(screen.queryByLabelText(aplica)).toBeNull();
  expect(await lasEntradas()).toHaveLength(1);
  expect(await losBorradores().listar()).toEqual([]);
});

it('sin guardar se pregunta, y quien sigue lo encuentra como estaba', async () => {
  await abrirla();
  await pulsar(es.comun.cerrar);
  expect(await screen.findByText(es.salida.titulo)).toBeOnTheScreen();
  await pulsar(es.salida.seguir);
  expect(screen.getByDisplayValue('Hoy pregunto yo.')).toBeOnTheScreen();
  expect(await lasEntradas()).toEqual([]);
});
